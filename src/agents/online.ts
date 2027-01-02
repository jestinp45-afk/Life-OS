import { addDays, isToday, thisMonth, today } from "../dates";
import { record } from "../extract";
import { buildPatternsForGroups } from "../patterns";
import type { Action, AgentId, Data, Group, Priority } from "../types";
import { getAgentProfile, getAgentSources } from "./registry";
import { routeMessage } from "./router";
import { retrieveAgentKnowledge, reviewEvidenceAtManager } from "./knowledge";
import { buildPersonalIntelligence } from "./intelligence";
import { coordinateAgents } from "./collaboration";
import { buildCentralOrchestration } from "./orchestration";
import { buildConversationContinuity, buildMemoryContext } from "./memory";
import type { ManagerCycle } from "../managers";
import type { CentralBrainPlan } from "../brain/types";
import { planCentralRequest, centralBrainModelPacket, assessEvidenceQuality } from "../brain";
import { publishAgentKnowledge, searchSharedKnowledge } from "../cloudKnowledge";
import { syncContinuousResearch } from "../continuousResearch";
import { getManagerForAgent } from "../managers/registry";
import { getDigitalWellbeingUsage, getDeviceBatteryStatus, getPermissionStatus } from "../nativeRuntime";

export const GROUPS: [Group, string, string][] = [
  ["tasks", "Tasks and habits", "Task titles, times and habit history."],
  ["study", "Study and career", "Assignments, deadlines and career goals."],
  ["health", "Health", "Check-ins, meals, medicines and skincare notes."],
  ["money", "Money", "Spending, budgets, income, savings and watchlist."],
  ["personal", "Personal goals", "Other goals and the Bible reading log."],
  ["documents", "Document notes", "Titles and notes of saved documents."],
];

// Each agent sees only the kinds of data it needs.
export const AGENT_GROUPS: Record<AgentId, Group[]> = {
  routine: ["tasks"], health: ["health"], medication: ["health"], diet: ["health"], sleep: ["health"], wellness: ["health"],
  finance: ["money"], study: ["study", "tasks"], career: ["study", "personal"], spiritual: ["personal"], relationships: ["personal", "tasks"],
  skincare: ["health"], activity: ["health", "tasks"], market: ["money"], digital: ["tasks"], documents: ["documents"], privacy: [],
};

export const sharedGroups = (d: Data, agent?: AgentId): Group[] =>
  (agent ? AGENT_GROUPS[agent] : GROUPS.map(g => g[0])).filter(g => d.settings.share[g]);

const cut = (s: unknown, n = 200) => String(s ?? "").slice(0, n);

// The Central Brain adds one or two manager-owned independent specialists for research checks.
// This does not grant those agents access to private records; these calls contain only the topic.
const RESEARCH_VERIFIERS: Partial<Record<AgentId, AgentId[]>> = {
  routine: ["digital", "documents"], health: ["documents", "medication"], medication: ["health", "documents"],
  diet: ["health", "documents"], sleep: ["health", "wellness"], wellness: ["health", "documents"],
  skincare: ["health", "documents"], activity: ["health", "sleep"], finance: ["market", "documents"],
  market: ["finance", "documents"], study: ["documents", "career"], career: ["study", "documents"],
  spiritual: ["documents"], relationships: ["wellness", "documents"], digital: ["routine", "wellness"],
  documents: ["study", "health"], privacy: ["documents", "routine"],
};

// Journal entries, prayer notes and relationship reflections are never included.
export function buildContext(d: Data, groups: Group[]) {
  const has = (g: Group) => groups.includes(g);
  const goal = (g: any) => ({ title: cut(g.title), area: g.area, target: g.target, progress: g.progress });
  const month = (rows: any[]) => rows.filter(x => x.date?.startsWith(thisMonth()));
  const ctx: any = { patterns: buildPatternsForGroups(d, groups).slice(0, 30) };
  if (has("tasks")) {
    ctx.openTasks = d.tasks.filter(t => !t.done).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 25).map(t => ({ title: cut(t.title), area: t.area, due: t.due, time: t.time, priority: t.priority, repeat: t.repeat }));
    ctx.habits = d.habits.slice(0, 20).map(h => ({ name: cut(h.name), time: h.time, doneToday: h.doneOn === today() }));
  }
  if (has("study")) {
    ctx.study = d.study.filter(x => !x.done).slice(0, 15).map(x => ({ title: cut(x.title), type: x.type, due: x.due }));
    ctx.careerGoals = d.goals.filter(g => ["Career", "Study"].includes(g.area)).slice(0, 10).map(goal);
  }
  if (has("health")) {
    ctx.checkins = d.checkins.filter(c => c.date >= addDays(today(), -14)).slice(0, 14).map(c => ({ date: c.date, mood: c.mood, energy: c.energy, sleepHours: c.sleepHours, note: cut(c.note) }));
    ctx.meals = d.meals.slice(0, 12).map(m => ({ date: m.date, name: cut(m.name), calories: m.calories }));
    ctx.medications = d.medications.slice(0, 20).map(m => ({ name: cut(m.name), time: m.time, instruction: cut(m.instruction), takenToday: isToday(m.takenAt) }));
    ctx.skincare = d.journal.filter(j => j.category === "skincare").slice(0, 5).map(j => ({ date: j.date, title: cut(j.title), note: cut(j.note) }));
  }
  if (has("money")) {
    ctx.thisMonth = {
      income: month(d.income).reduce((s, x) => s + Number(x.amount || 0), 0),
      expenses: month(d.expenses).slice(0, 40).map(x => ({ date: x.date, label: cut(x.label, 60), category: x.category, amount: x.amount })),
      budgets: d.budgets.filter(b => !b.month || b.month === thisMonth()).map(b => ({ category: b.category, limit: b.amount })),
    };
    ctx.savingsGoals = d.goals.filter(g => g.area === "Finance").slice(0, 10).map(goal);
    ctx.watchlist = d.watchlist.slice(0, 10).map(w => ({ symbol: cut(w.symbol, 60), note: cut(w.note) }));
  }
  if (has("personal")) {
    ctx.goals = d.goals.filter(g => !["Career", "Study", "Finance"].includes(g.area)).slice(0, 10).map(goal);
    ctx.bibleReadings = d.bibleReadings.slice(0, 7).map(r => ({ date: r.date, passage: cut(r.passage) }));
  }
  if (has("documents")) ctx.documents = d.documents.slice(0, 5).map(x => ({ name: cut(x.name), notes: cut(x.notes, 1500) }));
  return ctx;
}

// Splits the model's text from its suggested actions and discards anything malformed.
export function parseReply(raw: string): { text: string; actions: Action[] } {
  const [text, tail = ""] = String(raw).split("<<ACTIONS>>");
  const actions: Action[] = [];
  try {
    const list = JSON.parse(tail.replace(/```(json)?/g, "").trim());
    for (const a of Array.isArray(list) ? list.slice(0, 8) : []) {
      const id = `${Date.now()}-${actions.length}`;
      if (a?.type === "record") { const r = record(id, a.list, a.data); if (r) actions.push(r); }
      if (a?.type === "memory" && typeof a.text === "string" && a.text.trim()) actions.push({ id, type: "memory", text: cut(a.text.trim()) });
      if (a?.type === "task" && typeof a.title === "string" && a.title.trim()) {
        actions.push({
          id, type: "task", title: cut(a.title.trim(), 120),
          due: /^\d{4}-\d{2}-\d{2}$/.test(a.due) ? a.due : today(),
          time: /^([01]\d|2[0-3]):[0-5]\d$/.test(a.time) ? a.time : "09:00",
          priority: (["urgent", "high", "normal", "low"].includes(a.priority) ? a.priority : "normal") as Priority,
          repeat: ["Daily", "Weekly"].includes(a.repeat) ? a.repeat : "None",
        });
      }
    }
  } catch { /* no usable actions */ }
  return { text: text.trim() || "No response returned.", actions };
}

export async function askOnline(data: Data, token: string, message: string, options: { agent?: AgentId; deep?: boolean; managerCycle?: ManagerCycle; autonomyAlerts?: Array<Record<string, unknown>>; brainPlan?: CentralBrainPlan; accountId?: string } = {}) {
  const base = (import.meta.env.VITE_AI_WORKER_URL as string | undefined)?.replace(/\/+$/, "");
  if (!base) throw Error("No AI server address was set when this app was built.");
  if (!token) throw Error("Sign in first.");
  // The preference is stored locally and mirrored to the account-scoped D1 scheduler.
  // This is best-effort so a missing migration never blocks an on-demand answer.
  if (data.settings.continuousResearchEnabled !== false) await syncContinuousResearch(base, token, true).catch(() => undefined);
  const now = new Date();
  const plan = options.brainPlan || planCentralRequest(data, message, sharedGroups(data, options.agent), options.agent, now);
  const routed = routeMessage(message, options.agent);
  const coordinationMode = plan.intent.crossDomain || plan.selectedAgents.length > 1 || plan.intent.kind === "planning" || plan.intent.kind === "mixed";
  // The Central Brain owns multi-manager requests. A single-domain request is narrowed to its primary specialist.
  const activeAgent = coordinationMode ? undefined : (plan.primaryAgent || routed.agent || undefined);
  const profile = getAgentProfile(activeAgent);
  const permitted = plan.permittedGroups;
  const managerCoordination = options.managerCycle ? {
    generatedAt: options.managerCycle.generatedAt,
    reports: options.managerCycle.reports.filter(report => plan.selectedManagers.includes(report.manager)).map(report => {
      const findings = report.findings.filter(item => {
        // A manager may own several specialists; this request may only receive the
        // specific specialists selected by the Central Brain, not every peer in that team.
        if (!plan.selectedAgents.includes(item.agentId)) return false;
        const groups = AGENT_GROUPS[item.agentId] || [];
        return groups.length > 0 && groups.every(group => permitted.includes(group));
      });
      const central = options.managerCycle!.centralReviews.find(review => review.manager === report.manager);
      const completeSharedScope = findings.length === report.findings.length;
      return {
        manager: report.manager,
        generatedAt: report.generatedAt,
        firstVerification: completeSharedScope && findings.length ? report.firstVerification : { status: "unverified", method: "Review limited to user-authorised data groups.", checkedAt: report.generatedAt, reasons: ["The complete manager report was not shared; non-permitted findings were excluded from this request."] },
        centralVerification: completeSharedScope && findings.length ? central : { status: "unverified", method: "Review limited to user-authorised data groups.", reviewedAt: report.generatedAt, reasons: ["The complete manager report was not shared; non-permitted findings were excluded from this request."], findingsChecked: findings.length },
        findings: findings.slice(0, 10).map(item => ({ agent: item.agentId, title: item.title, detail: item.detail, priority: item.priority, sourceKind: item.sourceKind, sourceLabel: item.sourceLabel, checkedAt: item.checkedAt })),
        externalResearch: report.externalResearch,
      };
    }),
  } : undefined;

  // Retrieve evidence for up to three relevant specialist domains. Each domain is independently
  // reviewed by its manager and then rechecked by the Central Brain at the gateway.
  // Any specialist may conduct research through the shared, authenticated gateway.
  // The Central Brain selects relevant agents; the gateway applies a universal allowlist.
  const managerDelegatedAgents = plan.subtasks.flatMap(task => task.agentIds);
  const primaryResearchAgents = [...new Set(activeAgent ? [activeAgent] : managerDelegatedAgents.length ? managerDelegatedAgents : plan.selectedAgents)];
  const isResearchRequest = plan.intent.needsFreshExternalData || plan.intent.kind === "research" || !!options.deep;
  const verifierCandidates = isResearchRequest ? primaryResearchAgents.flatMap(agentId => RESEARCH_VERIFIERS[agentId] || []) : [];
  const evidenceLimit = plan.intent.complexity === "deep" || options.deep ? 5 : 4;
  const evidenceAgents = [...new Set([...primaryResearchAgents, ...verifierCandidates])].slice(0, evidenceLimit);
  // Reuse previously collected knowledge for this account, then refresh evidence through
  // approved live providers. Archive content is context only until current verification.
  const sharedArchivePromise = searchSharedKnowledge(token, message, 8).catch(() => []);
  const evidenceResults = await Promise.all(evidenceAgents.map(async agent => {
    try {
      const result = await retrieveAgentKnowledge(base, token, agent, message);
      result.sources = result.sources.map(source => ({ ...source, agentId: agent }));
      result.managerVerification = reviewEvidenceAtManager(result);
      result.centralVerification = { status: "unverified", checkedAt: new Date().toISOString(), reasons: ["The authenticated Central Brain gateway will independently re-check these source URLs."], items: [] };
      return result;
    } catch (error) {
      return {
        agent, query: message, sources: [], notice: error instanceof Error ? error.message : "Knowledge retrieval unavailable",
        managerVerification: { status: "unverified" as const, checkedAt: new Date().toISOString(), reasons: ["The responsible manager could not retrieve original source evidence."] },
        centralVerification: { status: "unverified" as const, checkedAt: new Date().toISOString(), reasons: ["The Central Brain had no source URLs to independently recheck."], items: [] },
      };
    }
  }));
  const sharedResearchArchive = await sharedArchivePromise;
  // Device usage stays local unless the user separately enables remote AI sharing.
  let digitalWellbeingUsage: Awaited<ReturnType<typeof getDigitalWellbeingUsage>> | null = null;
  if (data.settings.digitalWellbeingShare === true) {
    try {
      const usagePermission = await getPermissionStatus("usage-stats");
      if (usagePermission.status === "granted") digitalWellbeingUsage = await getDigitalWellbeingUsage(7);
    } catch { digitalWellbeingUsage = null; }
  }
  // Publishing is best-effort: a missing D1 binding must not prevent a live conversation.
  const sharedResearchPublish = await Promise.all(evidenceResults.map(result => publishAgentKnowledge(token, result).catch(() => ({ saved: 0 }))));
  const sharedResearchSaved = sharedResearchPublish.reduce((total, item) => total + item.saved, 0);
  const knowledge = evidenceResults.length ? {
    agent: evidenceResults[0].agent,
    query: message,
    sources: evidenceResults.flatMap(result => result.sources).slice(0, 8),
    notice: evidenceResults.every(result => !result.sources.length) ? evidenceResults.map(result => result.notice).filter(Boolean).join(" ") : undefined,
    managerVerification: {
      status: evidenceResults.some(result => result.managerVerification?.status === "conflicting") ? "conflicting" as const
        : evidenceResults.every(result => result.managerVerification?.status === "verified") ? "verified" as const
          : evidenceResults.some(result => result.managerVerification?.status === "partially-verified") ? "partially-verified" as const : "unverified" as const,
      checkedAt: now.toISOString(), reasons: evidenceResults.flatMap(result => result.managerVerification?.reasons || []).slice(0, 8),
    },
    centralVerification: {
      status: evidenceResults.some(result => result.centralVerification?.status === "conflicting") ? "conflicting" as const
        : evidenceResults.every(result => result.centralVerification?.status === "verified") ? "verified" as const
          : evidenceResults.some(result => result.centralVerification?.status === "partially-verified") ? "partially-verified" as const : "unverified" as const,
      checkedAt: now.toISOString(),
      reasons: evidenceResults.flatMap(result => result.centralVerification?.reasons || []).slice(0, 10),
      items: evidenceResults.flatMap(result => result.centralVerification?.items || []).slice(0, 8),
    },
  } : null;
  const evidenceQuality = assessEvidenceQuality(knowledge);
  const brainPacket = centralBrainModelPacket(plan);
  const personalAllowed = permitted.includes("personal");
  const deviceBattery = personalAllowed ? await getDeviceBatteryStatus().catch(() => null) : null;
  const res = await fetch(`${base}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(plan.intent.complexity === "deep" ? 120000 : 90000),
    body: JSON.stringify({
      message,
      agent: activeAgent,
      coordinationMode,
      brainPlan: brainPacket,
      evidenceQuality,
      route: { confidence: routed.confidence, reason: routed.reason },
      sourceIds: profile ? getAgentSources(profile.id).map(source => source.id) : plan.selectedAgents.flatMap(agent => getAgentSources(agent).map(source => source.id)).slice(0, 24),
      evidence: knowledge,
      deep: !!options.deep || plan.intent.complexity === "deep",
      now: `${now.toDateString()} ${now.toTimeString().slice(0, 5)} (${today()})`,
      // Personal facts travel only through the fact-level permission-filtered memory packet.
      // Keep non-personal response-style controls here; do not duplicate profile fields.
      style: {
        tone: data.settings.profile.tone,
        length: data.settings.profile.length,
        language: data.settings.profile.language,
      },
      memory: buildMemoryContext(data, message, permitted, plan.selectedAgents, options.accountId),
      history: buildConversationContinuity(data, permitted).slice(-plan.contextBudget.historyTurns),
      sharedGroups: permitted,
      memoryPolicy: {
        distinguish: ["known user-stated information", "inferred patterns", "unknown information"],
        askBeforeSensitiveReuse: true,
        neverPresentInferenceAsFact: true,
        askWhenUncertain: true,
      },
      context: {
        ...buildContext(data, permitted),
        personalIntelligence: buildPersonalIntelligence(data, permitted),
        centralCoordination: coordinateAgents(data, message, permitted, plan.selectedAgents),
        centralOrchestration: coordinationMode || plan.intent.kind === "planning" ? buildCentralOrchestration(data, message, permitted, undefined, 8, plan.selectedAgents) : undefined,
        managerCoordination,
        evidenceQuality,
        sharedResearchArchive: sharedResearchArchive.slice(0, 8).map(item => ({
          agent: item.agent_id, topic: item.topic, title: item.title, url: item.url,
          publisher: item.publisher, excerpt: item.excerpt, evidenceType: item.evidence_type,
          verificationStatus: item.verification_status, crossCheckStatus: item.cross_check_status, checkedAt: item.checked_at,
          publishedAt: item.published_at, updatedAt: item.updated_at, retrievedAt: item.retrieved_at,
          note: "Previously collected account-level research. Treat as historical context until freshly retrieved and independently rechecked.",
        })),
        sharedResearchSync: { attempted: evidenceResults.length, saved: sharedResearchSaved, archiveMatches: sharedResearchArchive.length },
        collectiveResearch: {
          delegatedAgents: evidenceResults.map(result => ({ agent: result.agent, manager: getManagerForAgent(result.agent), role: primaryResearchAgents.includes(result.agent) ? "primary-specialist" : "independent-cross-check", sourceCount: result.sources.length, providerStatus: result.providerStatus || {} })),
          distinctProviders: [...new Set(evidenceResults.flatMap(result => result.sources.map(source => source.providerId || "unknown")).filter(provider => provider !== "unknown"))],
          distinctPublishers: [...new Set(evidenceResults.flatMap(result => result.sources.map(source => source.publisher)).filter(Boolean))],
          crossVerificationNote: "Specialists independently queried the shared research gateway. Multiple providers or publishers indicate source diversity, not proof that every claim is true. The authenticated gateway separately rechecks original source URLs.",
        },
        ...(digitalWellbeingUsage ? { digitalWellbeingUsage: {
          days: digitalWellbeingUsage.days, totalForegroundMs: digitalWellbeingUsage.totalForegroundMs,
          apps: digitalWellbeingUsage.apps.slice(0, 15).map(app => ({ appName: app.appName, foregroundMs: app.foregroundMs, lastUsedAt: app.lastUsedAt })),
          source: digitalWellbeingUsage.source, limitations: digitalWellbeingUsage.limitations,
        } } : {}),
        autonomousExternalFindings: (options.autonomyAlerts || []).slice(0, 8).map(item => ({
          manager: String(item.manager || "career"), kind: String(item.kind || "opportunity"),
          title: String(item.title || "").slice(0, 220), summary: String(item.summary || "").slice(0, 700),
          source: String(item.source || ""), publisher: String(item.publisher || ""),
          publishedAt: item.publishedAt, updatedAt: item.updatedAt, retrievedAt: item.retrievedAt,
          centralCheckedAt: item.centralCheckedAt, eventDate: item.eventDate, applicationDeadline: item.applicationDeadline, managerStatus: String(item.managerStatus || "unverified"),
          centralStatus: String(item.centralStatus || "unverified"), limitations: Array.isArray(item.limitations) ? item.limitations.slice(0, 6) : [],
        })),
        surroundings: personalAllowed ? data.settings.sky : undefined,
        deviceContext: personalAllowed ? {
          battery: deviceBattery ? { percent: deviceBattery.percent, charging: deviceBattery.charging, observedAt: new Date(deviceBattery.observedAt).toISOString() } : undefined,
          dataSharing: "Personal data sharing is enabled by the user; only available summaries are included.",
        } : undefined,
        weatherContext: personalAllowed && data.settings.sky ? {
          summary: data.settings.sky,
          city: data.settings.manualWeatherCity || "User-selected/current location",
          observedAt: data.settings.weatherUpdatedAt || null,
          freshness: data.settings.weatherUpdatedAt
            ? (Date.now() - new Date(data.settings.weatherUpdatedAt).getTime() <= 3 * 60 * 60 * 1000 ? "recent" : "may-be-stale")
            : "timestamp-unavailable",
          note: "Weather context is shared only when Personal data sharing is enabled; it is not a live guarantee.",
        } : undefined,
      },
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Error(body.error || `Server error ${res.status}`);
  // Verification details are retained in the structured response and research log.
  // They are deliberately not appended to ordinary chat: the Central Brain should
  // communicate findings, limitations and useful updates in natural language.
  return parseReply(String(body.reply || "").trim());
}
