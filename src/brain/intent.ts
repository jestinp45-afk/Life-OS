import type { AgentId } from "../types";
import type { RequestComplexity, RequestIntent, RequestKind, ActionRisk, AgentMatch } from "./types";
import { getAgentProfile } from "../agents/registry";
import { getManagerForAgent, type ManagerId } from "../managers/registry";

const HINTS: Record<AgentId, Array<{ pattern: RegExp; weight: number; reason: string }>> = {
  routine: [
    { pattern: /\b(task|tasks|todo|to-do|routine|schedule|calendar|timetable|deadline|remind|reminder|plan my day|plan my week)\b/i, weight: 3, reason: "planning and commitments" },
    { pattern: /\b(overdue|due today|tomorrow|next week|time table|time-table)\b/i, weight: 1, reason: "time and deadline language" },
  ],
  health: [{ pattern: /\b(health|fitness|symptom|blood pressure|heart rate|check.?in|wellbeing|well-being|body)\b/i, weight: 3, reason: "health and fitness" }],
  medication: [{ pattern: /\b(medicine|medication|tablet|dose|dosage|pill|prescription|drug|missed dose)\b/i, weight: 4, reason: "medication-related request" }],
  diet: [{ pattern: /\b(diet|nutrition|meal|food|calorie|calories|protein|carbohydrate|hydration|water intake)\b/i, weight: 3, reason: "nutrition and meals" }],
  sleep: [{ pattern: /\b(sleep|bedtime|insomnia|wake up|sleep quality|rest|circadian)\b/i, weight: 3, reason: "sleep and recovery" }],
  wellness: [{ pattern: /\b(stress|mood|anxiety|emotion|mental health|mental wellness|overwhelmed|burnout|relaxation)\b/i, weight: 3, reason: "wellbeing and emotional support" }],
  finance: [{ pattern: /\b(budget|expense|expenses|saving|savings|income|money|spending|bill|cash flow|financial plan)\b/i, weight: 3, reason: "personal finance" }],
  study: [{ pattern: /\b(study|exam|assignment|revision|revise|notes|semester|subject|lecture|viva|syllabus|learning)\b/i, weight: 3, reason: "study and learning" }],
  career: [{ pattern: /\b(career|job|resume|résumé|cv|interview|skill|certification|fellowship|internship|volunteer|un volunteer|career path)\b/i, weight: 3, reason: "career and professional development" }],
  spiritual: [{ pattern: /\b(bible|scripture|prayer|faith|devotional|church|spiritual|verse|sermon)\b/i, weight: 3, reason: "spiritual growth" }],
  relationships: [{ pattern: /\b(relationship|partner|family|friend|communication|conflict|important date|birthday)\b/i, weight: 3, reason: "relationships and communication" }],
  skincare: [{ pattern: /\b(skin|skincare|skin care|acne|sunscreen|irritation|dermatology)\b/i, weight: 3, reason: "skin care" }],
  activity: [{ pattern: /\b(exercise|workout|walking|walk|stretch|meditation|meditate|breathing|yoga|mobility|physical activity)\b/i, weight: 3, reason: "daily activity and movement" }],
  market: [{ pattern: /\b(stock|stocks|share price|market|ticker|nse|bse|equity|company analysis|portfolio|investment|investing)\b/i, weight: 3, reason: "market research" }],
  digital: [{ pattern: /\b(screen time|social media|digital wellbeing|digital well-being|distraction|focus mode|phone usage)\b/i, weight: 3, reason: "digital wellbeing" }],
  documents: [
    { pattern: /\b(document|pdf|file|report|research|look up|find sources|research paper|academic paper|literature review|evidence|source review|citation|summari[sz]e|extract)\b/i, weight: 3, reason: "general research and source discovery" },
    { pattern: /\b(latest|current|recent|up to date)\b/i, weight: 3, reason: "current information request" },
  ],
  privacy: [{ pattern: /\b(privacy|security|permission|backup|restore|data sharing|encryption|account access)\b/i, weight: 4, reason: "privacy and security" }],
};

const CROSS_DOMAIN = /\b(across (my|all)|whole life|coordinate|collaborat|combine|overall|everything|balanced plan|weekly plan|life plan|integrate|compare all|multiple areas)\b/i;
const PLANNING = /\b(plan|prioriti[sz]e|schedule|organise|organize|roadmap|timeline|strategy|break (it|this|the goal) down)\b/i;
const RESEARCH = /\b(research|find|look up|latest|current|recent|compare|evidence|source|official|verify|opportunity|summit|conference|programme|program)\b/i;
const RECORD_UPDATE = /\b(i spent|i paid|i received|i earned|i ate|i slept|i completed|mark .* done|record|log this|save this|remember that)\b/i;
const AUTOMATION = /\b(automatically|automation|every day|daily at|weekly at|schedule a reminder|remind me|notify me|monitor|watch for|keep checking)\b/i;
const SENSITIVE_ACTION = /\b(send|publish|post|share|email|message|delete|remove|clear|buy|purchase|sell|trade|transfer|pay|apply|register|submit|book|cancel)\b/i;
const HIGH_IMPACT = /\b(dose|dosage|stop medication|start medication|diagnos|symptom|invest|investment|trade|sell shares|buy shares|loan|credit|tax|legal|password|delete account|share private|send message)\b/i;
const DEEP = /\b(deep research|comprehensive|in depth|in-depth|detailed analysis|full analysis|compare thoroughly|large dataset|all records|everything about)\b/i;
const QUICK = /\b(quickly|briefly|short answer|just tell me|what is|define|meaning of)\b/i;
const FRESH = /\b(today|right now|latest|current|currently|this week|recent|up to date|live|real.?time|open now|deadline|application deadline)\b/i;

function classifyKind(text: string): RequestKind {
  const kinds = [PLANNING.test(text), RESEARCH.test(text), RECORD_UPDATE.test(text), AUTOMATION.test(text)].filter(Boolean).length;
  if (kinds > 1) return "mixed";
  if (RECORD_UPDATE.test(text)) return "record-update";
  if (AUTOMATION.test(text)) return "automation";
  if (RESEARCH.test(text)) return "research";
  if (PLANNING.test(text)) return "planning";
  return /\?$|\b(what|why|how|when|where|who|explain|tell me|can you)\b/i.test(text) ? "question" : "conversation";
}

function classifyRisk(text: string): ActionRisk {
  if (HIGH_IMPACT.test(text)) return "sensitive-review";
  if (SENSITIVE_ACTION.test(text) || AUTOMATION.test(text) || RECORD_UPDATE.test(text)) return "approval-required";
  return "read-only";
}

function classifyComplexity(text: string, matchedDomains: number): RequestComplexity {
  if (DEEP.test(text) || matchedDomains >= 4 || text.length > 900) return "deep";
  if (QUICK.test(text) && matchedDomains <= 1 && text.length < 180) return "quick";
  return "standard";
}

export function classifyRequest(message: string, explicitAgent?: AgentId): RequestIntent {
  const text = String(message || "").trim().slice(0, 8000);
  const scores = new Map<AgentId, AgentMatch>();
  for (const agentId of Object.keys(HINTS) as AgentId[]) {
    const reasons: string[] = [];
    let score = 0;
    for (const hint of HINTS[agentId]) {
      if (hint.pattern.test(text)) { score += hint.weight; reasons.push(hint.reason); }
    }
    if (score > 0) scores.set(agentId, { agentId, score, reasons });
  }
  if (explicitAgent && getAgentProfile(explicitAgent)) {
    const current = scores.get(explicitAgent);
    scores.set(explicitAgent, { agentId: explicitAgent, score: Math.max(10, current?.score || 0), reasons: [...(current?.reasons || []), "explicit Central Brain routing hint"] });
  }
  const matches = [...scores.values()].sort((a, b) => b.score - a.score || a.agentId.localeCompare(b.agentId)).slice(0, 6);
  const managers = [...new Set(matches.map(match => getManagerForAgent(match.agentId)).filter((id): id is ManagerId => id !== null))];
  const crossDomain = CROSS_DOMAIN.test(text) || managers.length > 1 || matches.length > 1;
  const primaryAgent = explicitAgent && scores.has(explicitAgent)
    ? explicitAgent
    : matches.length && matches[0].score >= 3 ? matches[0].agentId : null;
  const confidence = !matches.length ? 0.35 : Math.min(0.98, 0.45 + matches[0].score * 0.07 + (matches.length === 1 ? 0.1 : 0));
  const kind = classifyKind(text);
  const uniqueDomains = new Set(matches.map(match => match.agentId)).size;
  const complexity = classifyComplexity(text, uniqueDomains);
  const actionRisk = classifyRisk(text);
  const needsFreshExternalData = FRESH.test(text) || (kind === "research" && matches.some(x => ["career", "market", "documents"].includes(x.agentId)));
  return {
    kind, complexity, actionRisk, primaryAgent, matches, managerIds: managers, crossDomain,
    needsFreshExternalData, confidence,
    summary: `${kind.replaceAll("-", " ")} request${crossDomain ? " spanning multiple domains" : ""}; ${matches.length ? `${matches.length} specialist signal(s)` : "no specialist signal"}; ${actionRisk} controls.`,
  };
}
