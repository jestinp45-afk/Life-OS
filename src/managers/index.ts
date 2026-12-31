import { AGENTS } from "../data";
import { runAll } from "../agents/engine";
import type { Data, AgentId, Finding } from "../types";

export type ManagerId = "daily-life" | "information" | "communication" | "progress-finance";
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

const CONFIG: Array<{ id: ManagerId; title: string; agents: AgentId[]; external: boolean; note: string }> = [
  { id: "daily-life", title: "Daily Life Manager", agents: ["routine", "medication", "relationships", "study", "health", "diet", "sleep", "wellness", "skincare", "activity", "spiritual"], external: false, note: "Reviews local events, family reminders, medication schedules, college responsibilities, wellbeing and daily routines." },
  { id: "information", title: "Information Manager", agents: ["career", "market", "documents", "privacy"], external: true, note: "Live global opportunities and current research require the configured online research connector; no external discovery is claimed in this local phase." },
  { id: "communication", title: "Communication Manager", agents: ["relationships", "digital", "privacy"], external: true, note: "Reviews local follow-up reminders. Reading message inboxes requires separately authorised provider integrations." },
  { id: "progress-finance", title: "Progress & Finance Manager", agents: ["study", "career", "finance", "market", "digital", "health", "diet", "sleep", "wellness", "skincare", "activity", "spiritual"], external: true, note: "Reviews local study, learning, wellbeing, expense, savings and watchlist records. Live stock prices require an external market-data source." },
];

function equalFinding(a: Finding, b: Finding): boolean {
  return a.id === b.id && a.agentId === b.agentId && a.title === b.title && a.detail === b.detail && a.priority === b.priority;
}

function firstReview(manager: ManagerId, configuredAgents: AgentId[], rows: Finding[], data: Data, checkedAt: string) {
  if (!rows.length) return { status: "unverified" as const, method: "Manager review against encrypted local records.", checkedAt, reasons: ["No finding was generated during this check; there is no claim to verify."] };
  const fresh = runAll(data, configuredAgents).flatMap(run => run.findings);
  const reasons: string[] = [];
  const inScope = rows.every(row => configuredAgents.includes(row.agentId));
  const matched = rows.every(row => fresh.some(current => equalFinding(row, current)));
  if (!inScope) reasons.push("A finding was returned by a specialist outside this manager's assigned scope.");
  if (!matched) reasons.push("At least one finding did not match the current local record calculation.");
  return {
    status: inScope && matched ? "verified" as const : "conflicting" as const,
    method: "Manager independently recalculated findings against the encrypted local records.",
    checkedAt,
    reasons,
  };
}

function centralReview(report: ManagerReport, data: Data, now: string): CentralBrainManagerReview {
  if (!report.findings.length) return { manager: report.manager, status: "unverified", method: "Central Brain independent local-record review.", reviewedAt: now, reasons: ["No manager finding was available for independent rechecking."], findingsChecked: 0 };
  // Deliberately rerun the specialists independently; do not reuse the manager's conclusion.
  const independentlyCalculated = runAll(data, report.specialistIds).flatMap(run => run.findings);
  const idsMatch = report.findings.every(item => independentlyCalculated.some(current => equalFinding(item, current))) && independentlyCalculated.length === report.findings.length;
  const sourcesLocal = report.findings.every(item => item.sourceKind === "local-record" && item.sourceLabel === "Life-OS encrypted local records");
  const reasons: string[] = [];
  if (!idsMatch) reasons.push("The Central Brain's independent recalculation did not match the manager report.");
  if (!sourcesLocal) reasons.push("At least one finding has an unrecognised or missing source provenance.");
  return {
    manager: report.manager,
    status: idsMatch && sourcesLocal ? "verified" : reasons.length ? "partially-verified" : "unverified",
    method: "Central Brain reran the assigned specialists and compared their results against the manager's source records.",
    reviewedAt: now,
    reasons,
    findingsChecked: report.findings.length,
  };
}

export function runAssistantManagers(data: Data, now = new Date()): ManagerCycle {
  const generatedAt = now.toISOString();
  const reports = CONFIG.map(config => {
    const findings = runAll(data, config.agents).flatMap(run => run.findings).map(row => ({
      ...row,
      sourceKind: "local-record" as const,
      sourceLabel: "Life-OS encrypted local records",
      checkedAt: generatedAt,
    }));
    return {
      id: `${config.id}:${generatedAt}`,
      manager: config.id,
      title: config.title,
      specialistIds: config.agents,
      findings,
      generatedAt,
      firstVerification: firstReview(config.id, config.agents, findings, data, generatedAt),
      externalResearch: !config.external
        ? { status: "not-run" as const, note: config.note }
        : config.id === "information"
          ? (data.autonomyPreferences?.enabled
            ? { status: "scheduled-active" as const, note: "Opt-in public opportunity discovery is scheduled on the server. Results remain subject to source availability and the two-level verification status shown in the intelligence inbox." }
            : { status: "scheduled-inactive" as const, note: "Background opportunity discovery is paused. Enable it in Intelligence → Central Brain → Life Intelligence Network." })
          : config.id === "progress-finance" && data.autonomyPreferences?.enabled && (data.autonomyPreferences.marketSymbols || []).length
            ? { status: "scheduled-active" as const, note: "The saved market watchlist is included in scheduled educational momentum and historical-volatility reviews. Market observations remain partially verified without an independent second market-data provider." }
            : config.id === "communication"
              ? { status: "limited" as const, note: "Local follow-up reminders work. Reading external inboxes needs separately authorised provider APIs and configured inbound webhooks; these are not active in this build." }
              : { status: "scheduled-inactive" as const, note: "No market symbols are saved for background market monitoring. Local expense, savings and study reviews remain available." },
    } satisfies ManagerReport;
  });
  const centralReviews = reports.map(report => centralReview(report, data, generatedAt));
  return { reports, centralReviews, generatedAt };
}

export function buildOpeningBrief(data: Data, cycle: ManagerCycle, now = new Date()): string {
  const day = now.toISOString().slice(0, 10);
  const nextWeek = new Date(now); nextWeek.setDate(nextWeek.getDate() + 7);
  const week = nextWeek.toISOString().slice(0, 10);
  const due = data.tasks.filter(task => !task.done && task.due <= week).sort((a, b) => a.due.localeCompare(b.due) || a.time.localeCompare(b.time));
  const overdue = due.filter(task => task.due < day);
  const dueToday = due.filter(task => task.due === day);
  const medication = data.medications.filter(item => item.active !== false);
  const incompleteStudy = data.study.filter(item => !item.done && item.due && item.due <= week);
  const month = day.slice(0, 7);
  const spent = data.expenses.filter(item => String(item.date || "").startsWith(month)).reduce((sum, item) => sum + Math.max(0, Number(item.amount) || 0), 0);
  const income = data.income.filter(item => String(item.date || "").startsWith(month)).reduce((sum, item) => sum + Math.max(0, Number(item.amount) || 0), 0);
  const openHabits = data.habits.filter(item => item.doneOn !== day);
  const lines = [`Welcome back${data.settings.name ? `, ${data.settings.name}` : ""}. I'm Life-OS, and I've started reviewing your day.`];
  if (overdue.length) lines.push(`${overdue.length} commitment${overdue.length === 1 ? " is" : "s are"} overdue: ${overdue.slice(0, 3).map(item => item.title).join(", ")}.`);
  if (dueToday.length) lines.push(`Today you have ${dueToday.length} upcoming commitment${dueToday.length === 1 ? "" : "s"}: ${dueToday.slice(0, 3).map(item => `${item.title}${item.time ? ` at ${item.time}` : ""}`).join(", ")}.`);
  if (incompleteStudy.length) lines.push(`${incompleteStudy.length} study or college item${incompleteStudy.length === 1 ? "" : "s"} need attention this week.`);
  if (medication.length) lines.push(`I found ${medication.length} active medication reminder${medication.length === 1 ? "" : "s"} in your saved schedule. Follow the instructions provided by your prescriber.`);
  if (spent || income) lines.push(`Your recorded finances this month show ₹${spent.toFixed(0)} expenses and ₹${income.toFixed(0)} income.`);
  if (openHabits.length) lines.push(`${openHabits.length} routine or learning habit${openHabits.length === 1 ? " is" : "s are"} still to be checked today.`);
  if (data.autonomyPreferences?.enabled) {
    const recent = (data.autonomyAlerts || []).filter(item => Date.now() - Date.parse(item.createdAt) <= 14 * 86400000).slice(0, 8);
    const fullyChecked = recent.filter(item => item.managerStatus === "verified" && item.centralStatus === "verified").length;
    const needsReview = recent.filter(item => item.centralStatus !== "verified").length;
    if (fullyChecked) lines.push(`My background research inbox contains ${fullyChecked} item(s) that passed both source-review levels. I can brief you on them.`);
    if (needsReview) lines.push(`${needsReview} background finding(s) still have limitations or incomplete verification; I will explain those before treating them as confirmed.`);
  }
  const pausedManagers = cycle.reports.filter(report => report.externalResearch.status === "scheduled-inactive");
  if (pausedManagers.some(report => report.manager === "information")) lines.push("Background global-opportunity discovery is paused. You can enable it once in my Life Intelligence Network; you do not need to manage individual research agents.");
  if (pausedManagers.some(report => report.manager === "progress-finance")) lines.push("I can review your locally recorded expenses and savings. Scheduled market watchlist monitoring needs saved ticker symbols and enabled background intelligence.");
  if (cycle.reports.some(report => report.externalResearch.status === "limited")) lines.push("I can remind you about communication follow-ups, but I cannot read private message inboxes until a supported provider connection and its inbound permissions are configured.");
  lines.push("You can speak naturally. Tell me what has changed, or ask me to look into something.");
  return lines.join("\n\n");
}

export function managerDashboard(cycle: ManagerCycle) {
  return cycle.reports.map(report => ({
    id: report.manager,
    title: report.title,
    specialists: report.specialistIds.map(id => AGENTS.find(agent => agent.id === id)?.name || id),
    findings: report.findings.length,
    firstStatus: report.firstVerification.status,
    centralStatus: cycle.centralReviews.find(review => review.manager === report.manager)?.status || "unverified",
    note: report.externalResearch.note,
  }));
}

export function buildManagerReviewSummary(cycle: ManagerCycle): string {
  const names: Record<ManagerId, string> = {
    "daily-life": "Daily Life Manager",
    information: "Information Manager",
    communication: "Communication Manager",
    "progress-finance": "Progress & Finance Manager",
  };
  const lines = cycle.reports.map(report => {
    const central = cycle.centralReviews.find(review => review.manager === report.manager);
    const findingText = report.findings.length
      ? `${report.findings.length} local finding(s)`
      : "no local finding to verify";
    return `• ${names[report.manager]}: ${findingText}; first review ${report.firstVerification.status}; Central Brain review ${central?.status || "unverified"}. ${report.externalResearch.note}`;
  });
  return `Assistant Manager review (local records)

${lines.join("\n")}`;
}
