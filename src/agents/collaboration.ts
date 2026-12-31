import type { AgentId, Data, Group } from "../types";
import { AGENT_REGISTRY, getAgentProfile } from "./registry";

/** Collaboration contract: specialists are read-only advisors. Only the Central Brain
 * selects participants, supplies permission-scoped summaries, resolves conflicts and presents
 * proposals. Agents never invoke or message one another. */
export type CollaborationProposal = {
  id: string; agentId: AgentId; agentName: string; domain: string;
  recommendation: string; rationale: string; priority: "high" | "normal" | "low";
  requiresApproval: true; dataGroupsUsed: Group[];
};
export type CollaborationConflict = { id: string; description: string; resolution: string };
export type CollaborationPlan = {
  coordinator: "central-brain"; participants: AgentId[]; proposals: CollaborationProposal[];
  conflicts: CollaborationConflict[]; summary: string; governance: string[];
};

const ACCESS = Object.fromEntries(AGENT_REGISTRY.map(agent => [agent.id, agent.dataGroups])) as Record<AgentId, Group[]>;

const DOMAIN_TERMS: Record<AgentId, RegExp> = {
  routine:/schedule|routine|task|calendar|plan|deadline|tomorrow|week|workload/i,
  health:/health|fitness|wellbeing|recovery|sleep|energy/i,
  medication:/medicine|medication|dose|pill|prescription/i,
  diet:/diet|meal|nutrition|food|calorie|hydration/i,
  sleep:/sleep|rest|bedtime|recovery/i,
  wellness:/stress|mood|wellness|mental|energy/i,
  finance:/finance|budget|expense|saving|money|spending/i,
  study:/study|exam|assignment|revision|learning|deadline/i,
  career:/career|job|skill|resume|professional/i,
  spiritual:/faith|bible|prayer|spiritual/i,
  relationships:/relationship|family|communication|friend/i,
  skincare:/skin|skincare|acne/i,
  activity:/exercise|workout|activity|walk|fitness/i,
  market:/market|investment|stock|share/i,
  digital:/screen|digital|distraction|focus/i,
  documents:/document|pdf|file|research/i,
  privacy:/privacy|security|permission|backup/i,
};
const hasGroup = (allowed: Group[], group: Group) => allowed.includes(group);
const safeCount = (n: number) => Math.max(0, n);

function specialistProposal(agentId: AgentId, data: Data, permitted: Group[]): CollaborationProposal | null {
  const used = ACCESS[agentId].filter(g => permitted.includes(g));
  if (!used.length && ACCESS[agentId].length) return null;
  const openTasks = hasGroup(used,"tasks") ? data.tasks.filter(x => !x.done) : [];
  const study = hasGroup(used,"study") ? data.study.filter((x:any) => !x.done) : [];
  const checkins = hasGroup(used,"health") ? data.checkins.slice(0,7) : [];
  const expenses = hasGroup(used,"money") ? data.expenses.filter((x:any) => String(x.date||"").startsWith(new Date().toISOString().slice(0,7))) : [];
  let recommendation = "Review this area and add current information before making a change.";
  let rationale = "There is not enough permitted information to make a specific recommendation.";
  let priority: CollaborationProposal["priority"] = "low";
  switch (agentId) {
    case "routine": {
      const overdue = openTasks.filter(x => x.due < new Date().toISOString().slice(0,10)).length;
      recommendation = overdue ? `Review ${overdue} overdue task${overdue===1?"":"s"} and decide which remain relevant before rescheduling.` : `Protect time for ${safeCount(openTasks.length)} open task${openTasks.length===1?"":"s"}; leave a buffer for unexpected work.`;
      rationale = `${openTasks.length} open tasks were visible to the Routine Agent.`; priority = overdue ? "high":"normal"; break;
    }
    case "study":
      if (!study.length) return null;
      recommendation = `Prioritise the nearest ${Math.min(3,study.length)} study deadline${study.length===1?"":"s"}; split larger work into short revision blocks.`;
      rationale = `${study.length} incomplete study items and task dates were available.`; priority = study.some((x:any)=>x.due && x.due < new Date().toISOString().slice(0,10)) ? "high":"normal"; break;
    case "health": case "sleep": case "wellness": case "activity":
      if (!checkins.length) return null;
      recommendation = "Use recent check-ins to keep activity and recovery realistic; avoid treating a short record as a diagnosis.";
      rationale = `${checkins.length} recent check-in records were available; no clinical conclusion is inferred.`; break;
    case "finance": case "market":
      if (!hasGroup(used,"money")) return null;
      recommendation = agentId === "finance" ? "Review current-month spending against your budgets before taking on discretionary commitments." : "Treat watchlist ideas as research only; verify current market data before making any investment decision.";
      rationale = `${expenses.length} current-month expense records were available. No live market feed is assumed.`; priority = expenses.length ? "normal":"low"; break;
    case "diet": case "medication": case "skincare":
      if (!checkins.length && !(hasGroup(used,"health") && (data.meals.length || data.medications.length))) return null;
      recommendation = agentId === "medication" ? "Use your prescribed instructions as the source of truth; confirm uncertainties with a pharmacist or prescriber. No medication changes are proposed." : "Review recorded health information and keep any changes consistent with professional advice.";
      rationale = "Only health-group information permitted by settings is considered."; break;
    case "career":
      if (!hasGroup(used,"study") && !hasGroup(used,"personal")) return null;
      recommendation = "Choose one concrete skill or career milestone and define a small next step."; rationale = "Career and personal goal metadata are within this agent's permitted scope."; break;
    case "spiritual":
      recommendation = "If useful, reserve a quiet, pressure-free time for reflection or Bible reading; missed routines do not imply failure."; rationale = "Only personal goal and reading-log scope is permitted; journal and prayer-note content is not accessed."; break;
    case "relationships":
      recommendation = "For a difficult conversation, clarify the concern and desired outcome before responding; private journal content is excluded."; rationale = "Only permitted personal/task metadata is available; relationship reflections are never shared."; break;
    case "digital":
      recommendation = "Choose one distraction to reduce during a focused work block and review whether the change helps."; rationale = "Only task metadata is available; device telemetry is not connected."; break;
    case "documents":
      if (!hasGroup(used,"documents") || !data.documents.length) return null;
      recommendation = "Review saved document notes and verify original sources before relying on extracted information."; rationale = `${data.documents.length} document records are within the permitted document scope.`; break;
    case "privacy":
      recommendation = "Review connected-service permissions and keep sensitive categories disabled unless a feature clearly needs them."; rationale = "Privacy Agent receives no personal data groups."; break;
  }
  const profile = getAgentProfile(agentId);
  return { id:`${agentId}-${Date.now()}`, agentId, agentName:profile?.name || agentId, domain:profile?.area || agentId,
    recommendation, rationale, priority, requiresApproval:true, dataGroupsUsed:used };
}

/** Central Brain's deterministic collaboration pass. Specialists return bounded proposals;
 * the coordinator alone filters, ranks and resolves them. No writes or side effects occur. */
export function coordinateAgents(data: Data, request: string, enabledGroups: Group[], selectedAgentIds?: AgentId[]): CollaborationPlan {
  // When called by the new Central Brain planner, respect its explicit specialist shortlist.
  // Legacy local callers can continue to rely on the keyword router.
  const selected = selectedAgentIds
    ? AGENT_REGISTRY.filter(agent => selectedAgentIds.includes(agent.id))
    : AGENT_REGISTRY.filter(agent => DOMAIN_TERMS[agent.id].test(request) || /balanced|coordinate|whole life|across|weekly plan|daily plan/i.test(request));
  const participants = selected.filter(agent => ACCESS[agent.id].length === 0 || ACCESS[agent.id].some(g => enabledGroups.includes(g))).map(a=>a.id);
  const proposals = participants.map(id => specialistProposal(id,data,enabledGroups)).filter((x): x is CollaborationProposal => !!x)
    .sort((a,b)=>({high:0,normal:1,low:2}[a.priority]-({high:0,normal:1,low:2}[b.priority]))).slice(0,10);
  const conflicts: CollaborationConflict[] = [];
  const hasRecovery = proposals.some(p => ["health","sleep","wellness","activity"].includes(p.agentId));
  const hasHighLoad = proposals.some(p => ["routine","study"].includes(p.agentId) && p.priority === "high");
  if (hasRecovery && hasHighLoad) conflicts.push({id:"load-vs-recovery",description:"Productivity priorities may compete with recovery needs.",resolution:"Central Brain prioritises a realistic workload and presents optional changes for user approval; no specialist can override another."});
  if (proposals.some(p=>p.agentId==="finance") && proposals.some(p=>p.agentId==="market")) conflicts.push({id:"budget-vs-investment",description:"Budget planning and investment research have different risk objectives.",resolution:"Keep essential budgets and emergency savings separate from investment research; no transaction is permitted."});
  return { coordinator:"central-brain", participants, proposals, conflicts,
    summary: proposals.length ? `Central Brain coordinated ${proposals.length} bounded specialist proposal${proposals.length===1?"":"s"} from ${participants.length} selected agent${participants.length===1?"":"s"}.` : "No specialist proposal was generated from the available permissions and records.",
    governance:["Central Brain is the only coordinator and the only component allowed to combine proposals.","Specialists are read-only advisors; no direct agent-to-agent calls, messages or shared memory.","Each specialist receives only its declared data groups when the user has enabled sharing.","Every proposed action requires explicit user approval; this collaboration pass changes no records.","Private journals, prayer notes, passwords and raw relationship reflections are excluded.","Health, medication and financial recommendations remain informational and cannot trigger clinical or financial actions."] };
}
