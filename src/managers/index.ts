import { AGENTS } from "../data";
import { runAll } from "../agents/engine";
import type { Data, AgentId, Finding, Group, Run } from "../types";
import { MANAGER_REGISTRY, type ManagerId, type ManagerProfile } from "./registry";

export { MANAGER_REGISTRY, getManagerForAgent, getManagerProfile, managerCoverage } from "./registry";
export type { ManagerId, ManagerProfile } from "./registry";
export type VerificationStatus = "verified" | "partially-verified" | "conflicting" | "unverified";
export type ManagerFinding = Finding & { sourceKind: "local-record"; sourceLabel: string; checkedAt: string };
export type ManagerReport = {
  id: string;
  manager: ManagerId;
  title: string;
  specialistIds: AgentId[];
  findings: ManagerFinding[];
  generatedAt: string;
  firstVerification: { status: VerificationStatus; method: string; checkedAt: string; reasons: string[] };
  externalResearch: { status: "not-run" | "requires-online-connector" | "scheduled-active" | "scheduled-inactive" | "limited"; note: string };
};
export type CentralBrainManagerReview = {
  manager: ManagerId;
  status: VerificationStatus;
  method: string;
  reviewedAt: string;
  reasons: string[];
  findingsChecked: number;
};
export type ManagerCycle = { reports: ManagerReport[]; centralReviews: CentralBrainManagerReview[]; generatedAt: string };

function equalFinding(a: Finding, b: Finding): boolean {
  return a.id === b.id && a.agentId === b.agentId && a.title === b.title && a.detail === b.detail && a.priority === b.priority && a.createdAt === b.createdAt;
}

function indexRuns(runs: Run[]) {
  const result = new Map<AgentId, Finding[]>();
  for (const run of runs) result.set(run.agentId, run.findings);
  return result;
}

function reviewManagerOutput(manager: ManagerProfile, rows: ManagerFinding[], checkedAt: string) {
  const assigned = new Set(manager.agentIds);
  const reasons: string[] = [];
  const withinScope = rows.every(row => assigned.has(row.agentId));
  const provenance = rows.every(row => row.sourceKind === "local-record" && row.sourceLabel === "Life-OS encrypted local records" && row.checkedAt === checkedAt);
  const shaped = rows.every(row => typeof row.id === "string" && !!row.title && !!row.detail && !!row.createdAt);
  if (!withinScope) reasons.push("A finding was returned by a specialist outside this manager's primary ownership scope.");
  if (!provenance) reasons.push("A finding is missing the expected local-record provenance metadata.");
  if (!shaped) reasons.push("At least one finding is missing a required identifier, title, detail or timestamp.");
  if (!rows.length) reasons.push("No finding was generated during this check; there is nothing to verify.");
  return {
    status: rows.length && withinScope && provenance && shaped ? "verified" as const : rows.length ? "conflicting" as const : "unverified" as const,
    method: "Manager checked primary agent ownership, required fields and local-record provenance. The Central Brain performs a separate deterministic replay.",
    checkedAt,
    reasons,
  };
}

function centralReview(report: ManagerReport, independent: Map<AgentId, Finding[]>, now: string): CentralBrainManagerReview {
  const recalculated = report.specialistIds.flatMap(agentId => independent.get(agentId) || []);
  const match = report.findings.length === recalculated.length && report.findings.every(item => recalculated.some(current => equalFinding(item, current)));
  const reasons: string[] = [];
  if (!report.findings.length) reasons.push("No manager finding was available for the Central Brain replay.");
  if (!match) reasons.push("The Central Brain's independent specialist replay did not exactly match the manager's findings.");
  const provenance = report.findings.every(item => item.sourceKind === "local-record" && item.sourceLabel === "Life-OS encrypted local records");
  if (!provenance) reasons.push("At least one finding has an unrecognised source provenance.");
  return {
    manager: report.manager,
    status: report.findings.length && match && provenance ? "verified" : report.findings.length ? "conflicting" : "unverified",
    method: "Central Brain independently reran the assigned deterministic specialists and compared every finding, including identifiers, content and timestamps.",
    reviewedAt: now,
    reasons,
    findingsChecked: report.findings.length,
  };
}

function researchState(manager: ManagerProfile, data: Data): ManagerReport["externalResearch"] {
  const enabled = data.autonomyPreferences?.enabled === true;
  if (manager.researchMode === "local-only") return { status: "not-run", note: "This manager reviews local records only. It does not claim external research." };
  if (manager.researchMode === "scheduled") {
    if (manager.id === "market-intelligence") {
      const symbols = data.autonomyPreferences?.marketSymbols || [];
      if (enabled && symbols.length) return { status: "scheduled-active", note: "The opt-in server monitor can review saved symbols. Quotes still depend on the configured market-data provider and are never invented when unavailable." };
      return { status: "scheduled-inactive", note: enabled ? "Background market monitoring is enabled, but no watchlist symbols are saved." : "Background market monitoring is paused. Enable it and save symbols before expecting scheduled checks." };
    }
    return enabled
      ? { status: "scheduled-active", note: "The opt-in server research schedule is enabled. Individual results still require current source retrieval and independent verification." }
      : { status: "scheduled-inactive", note: "Scheduled research is paused. No background scan is claimed while the preference is disabled." };
  }
  return data.settings.online
    ? { status: "limited", note: "External research is available on demand through the configured authenticated gateway; this manager does not run a continuous external scan." }
    : { status: "requires-online-connector", note: "On-demand external research requires the authenticated AI gateway and the relevant source connection." };
}


function scopeManagerData(data: Data, groups: Group[]): Data {
  const has = (group: Group) => groups.includes(group);
  const goals = data.goals.filter(goal =>
    (has("study") && goal.area === "Study") ||
    ((has("study") || has("personal")) && goal.area === "Career") ||
    (has("money") && goal.area === "Finance") ||
    (has("health") && goal.area === "Health") ||
    (has("personal") && ["Personal", "Relationships", "Digital", "Spiritual"].includes(goal.area))
  );
  return {
    ...data,
    tasks: has("tasks") ? data.tasks : [],
    habits: has("tasks") ? data.habits : [],
    study: has("study") ? data.study : [],
    goals,
    checkins: has("health") ? data.checkins : [],
    medications: has("health") ? data.medications : [],
    meals: has("health") ? data.meals : [],
    activityLogs: has("health") ? data.activityLogs : [],
    sleepLogs: has("health") ? data.sleepLogs : [],
    hydration: has("health") ? data.hydration : [],
    journal: has("health") ? data.journal.filter(row => row.category === "skincare") : [],
    prayers: [],
    memory: [],
    chats: [],
    feedback: [],
    expenses: has("money") ? data.expenses : [],
    income: has("money") ? data.income : [],
    budgets: has("money") ? data.budgets : [],
    watchlist: has("money") ? data.watchlist : [],
    bibleReadings: has("personal") ? data.bibleReadings : [],
    documents: has("documents") ? data.documents : [],
  };
}

/**
 * Manager workforce cycle. Specialist rules are evaluated once for manager reports and once
 * independently for Central Brain verification. This replaces the previous per-manager
 * repeated full recalculation and keeps request-time work to two passes over only selected agents.
 */
export function runAssistantManagers(data: Data, now = new Date(), selectedAgentIds?: AgentId[], permittedGroups?: Group[]): ManagerCycle {
  const generatedAt = now.toISOString();
  const replayTime = new Date(generatedAt);
  const selected = selectedAgentIds ? new Set(selectedAgentIds) : null;
  const managerAgents = new Map(MANAGER_REGISTRY.map(manager => [
    manager.id, manager.agentIds.filter(agentId => !selected || selected.has(agentId)),
  ]));
  const activeAgentIds = [...managerAgents.values()].flat();
  const managerInput = permittedGroups ? scopeManagerData(data, permittedGroups) : data;
  // Only run specialists selected by this request. The dashboard can call this without a
  // filter when it needs a complete workforce refresh.
  const firstPass = indexRuns(runAll(managerInput, activeAgentIds, replayTime));
  const independentPass = indexRuns(runAll(managerInput, activeAgentIds, replayTime));
  const reports: ManagerReport[] = MANAGER_REGISTRY.map(manager => {
    const specialistIds = managerAgents.get(manager.id) || [];
    const findings = specialistIds.flatMap(agentId => firstPass.get(agentId) || []).map(row => ({
      ...row,
      sourceKind: "local-record" as const,
      sourceLabel: "Life-OS encrypted local records",
      checkedAt: generatedAt,
    }));
    return {
      id: `${manager.id}:${generatedAt}`,
      manager: manager.id,
      title: manager.title,
      specialistIds,
      findings,
      generatedAt,
      firstVerification: reviewManagerOutput(manager, findings, generatedAt),
      externalResearch: researchState(manager, data),
    };
  });
  const centralReviews = reports.map(report => centralReview(report, independentPass, generatedAt));
  return { reports, centralReviews, generatedAt };
}

export function buildOpeningBrief(data: Data, cycle: ManagerCycle, now = new Date()): string {
  const day = now.toISOString().slice(0, 10);
  const nextWeek = new Date(now); nextWeek.setDate(nextWeek.getDate() + 7);
  const week = nextWeek.toISOString().slice(0, 10);
  const due = data.tasks.filter(task => !task.done && task.due <= week).sort((a, b) => a.due.localeCompare(b.due) || a.time.localeCompare(b.time));
  const overdue = due.filter(task => task.due < day);
  const dueToday = due.filter(task => task.due === day);
  const studyItems = data.study.filter(item => !item.done && item.due && item.due <= week);
  const lines = [`Welcome back${data.settings.name ? `, ${data.settings.name}` : ""}. I'm your Life-OS companion.`];
  if (overdue.length) lines.push(`${overdue.length} commitment${overdue.length === 1 ? " is" : "s are"} overdue: ${overdue.slice(0, 3).map(item => item.title).join(", ")}.`);
  if (dueToday.length) lines.push(`You have ${dueToday.length} commitment${dueToday.length === 1 ? "" : "s"} today: ${dueToday.slice(0, 3).map(item => `${item.title}${item.time ? ` at ${item.time}` : ""}`).join(", ")}.`);
  if (studyItems.length) lines.push(`${studyItems.length} study or college item${studyItems.length === 1 ? " needs" : "s need"} attention this week.`);
  const activeMedications = (data.medications || []).filter(item => item.active !== false);
  if (activeMedications.length) lines.push(`${activeMedications.length} medication reminder${activeMedications.length === 1 ? " is" : "s are"} saved. Follow the schedule and instructions provided by your healthcare professional.`);
  if (data.autonomyPreferences?.enabled) {
    const recent = (data.autonomyAlerts || []).filter(item => Date.now() - Date.parse(item.createdAt) <= 14 * 86400000).slice(0, 8);
    const checked = recent.filter(item => item.managerStatus === "verified" && item.centralStatus === "verified").length;
    const review = recent.length - checked;
    if (checked) lines.push(`${checked} background finding(s) passed both review levels.`);
    if (review) lines.push(`${review} finding(s) still have limitations or incomplete verification.`);
  }
  const paused = cycle.reports.filter(report => report.externalResearch.status === "scheduled-inactive");
  if (paused.some(report => report.manager === "career")) lines.push("Global opportunity discovery is paused; no current programme scan is claimed.");
  if (paused.some(report => report.manager === "market-intelligence")) lines.push("Market monitoring is paused or has no saved symbols.");
  lines.push("You can speak naturally or type a request whenever you're ready.");
  return lines.join("\n\n");
}

export function managerDashboard(cycle: ManagerCycle) {
  return cycle.reports.map(report => ({
    id: report.manager,
    title: report.title,
    specialists: report.specialistIds.map(id => AGENTS.find(agent => agent.id === id)?.name || id),
    specialistIds: report.specialistIds,
    findings: report.findings.length,
    firstStatus: report.firstVerification.status,
    centralStatus: cycle.centralReviews.find(review => review.manager === report.manager)?.status || "unverified",
    note: report.externalResearch.note,
    externalStatus: report.externalResearch.status,
  }));
}

export function buildManagerReviewSummary(cycle: ManagerCycle): string {
  const lines = cycle.reports.map(report => {
    const central = cycle.centralReviews.find(review => review.manager === report.manager);
    const findingText = report.findings.length ? `${report.findings.length} local finding(s)` : "no local finding to verify";
    return `• ${report.title}: ${findingText}; manager check ${report.firstVerification.status}; Central Brain replay ${central?.status || "unverified"}. ${report.externalResearch.note}`;
  });
  return `Manager network review (local records)\n\n${lines.join("\n")}`;
}
