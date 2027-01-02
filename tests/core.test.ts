import { describe, expect, it } from "vitest";
import { addDays, toDateTime, today } from "../src/dates";
import { toggleTask } from "../src/tasks";
import { total } from "../src/util";
import { extract } from "../src/extract";
import { detectSpeechLanguage, resolveSpeechLanguage } from "../src/voice";
import { initial } from "../src/data";
import { buildProactiveConversation, buildProactiveDashboard } from "../src/agents/proactive";
import { buildReminders, reminderId } from "../src/reminders";
import type { Task } from "../src/types";

const task: Task = { id: "a", title: "t", area: "Personal", due: today(), time: "09:00", priority: "normal", done: false, repeat: "Daily" };

describe("core logic", () => {
  it("crosses a year boundary", () => expect(addDays("2026-12-31", 1)).toBe("2027-01-01"));
  it("rejects a bad date", () => expect(toDateTime("", "09:00")).toBeNull());
  it("adds amounts", () => expect(total([{ amount: "2" }, { amount: 3 }, {}])).toBe(5));
  it("creates and removes the next repeat", () => {
    const done = toggleTask([task], "a", true, "b");
    expect(done.find(x => x.id === "b")?.due).toBe(addDays(today(), 1));
    expect(toggleTask(done, "a", false, "c")).toHaveLength(1);
  });
});

describe("offline phrases", () => {
  const first = (s: string): any => extract(s)[0];
  it("reads commas and decimals", () => {
    expect(first("received 50,000 salary").data.amount).toBe(50000);
    expect(first("spent 1,200 on rent").data.amount).toBe(1200);
    expect(first("spent 12.50 on tea").data.amount).toBe(12.5);
    expect(first("slept 7.5 hours").data.sleepHours).toBe(7.5);
  });
  it("reads reminder times", () => {
    expect(first("remind me to call mom at 5pm")).toMatchObject({ title: "call mom", time: "17:00" });
    expect(first("remind me to call mom at 5:30 p.m.")).toMatchObject({ title: "call mom", time: "17:30" });
    expect(first("remind me to call mom at 17:00 tomorrow")).toMatchObject({ title: "call mom", time: "17:00", due: addDays(today(), 1) });
    expect(first("remind me to call mom tomorrow at 12am")).toMatchObject({ time: "00:00", due: addDays(today(), 1) });
  });
  it("still splits sentences", () => expect(extract("spent 20 on tea. slept 6 hours")).toHaveLength(2));
});

describe("overdue repeats", () => {
  it("keeps today's occurrence", () => {
    const late = { ...task, due: addDays(today(), -1) };
    expect(toggleTask([late], "a", true, "b").find(x => x.id === "b")?.due).toBe(today());
  });
});

import { AGENT_REGISTRY, KNOWLEDGE_SOURCES, getAgentProfile } from "../src/agents/registry.ts";
import { routeMessage, validateAgentId } from "../src/agents/router.ts";

describe("agent intelligence foundation", () => {
  it("registers every existing agent exactly once", () => {
    expect(AGENT_REGISTRY.length).toBe(17);
    expect(new Set(AGENT_REGISTRY.map(a => a.id)).size).toBe(AGENT_REGISTRY.length);
  });
  it("maps each agent to source metadata and data permissions", () => {
    for (const agent of AGENT_REGISTRY) {
      expect(agent.sourceIds.every(id => KNOWLEDGE_SOURCES.some(s => s.id === id))).toBe(true);
      expect(Array.isArray(agent.dataGroups)).toBe(true);
      expect(agent.safety.length).toBeGreaterThan(0);
    }
  });
  it("prioritises explicit agent selection", () => {
    expect(routeMessage("help me plan meals", "study")).toMatchObject({agent:"study",confidence:"explicit"});
  });
  it("routes topics to specialist agents and unknown topics to Central Brain", () => {
    expect(routeMessage("Can you explain my nutrition and calories?").agent).toBe("diet");
    expect(routeMessage("What should I do with my day?", "routine").agent).toBe("routine");
    expect(routeMessage("Tell me something interesting").confidence).toBe("central");
  });
  it("rejects unknown agent identifiers", () => {
    expect(validateAgentId("health")).toBe(true);
    expect(validateAgentId("made-up-agent")).toBe(false);
    expect(getAgentProfile("made-up-agent")).toBeNull();
  });
});

import { buildPersonalIntelligence, feedbackForReply } from "../src/agents/intelligence";
import { initial, NAV, AGENTS } from "../src/data";

describe("Phase 3 personal intelligence", () => {
  it("builds progress and recommendations from local records", () => {
    const data = {
      ...initial,
      tasks: [{ ...task, done: true, completedOn: today() }],
      goals: [{ id: "g1", title: "Learn a skill", area: "Career", progress: 0 }],
      checkins: [{ date: today(), sleepHours: 6 }],
    };
    const result = buildPersonalIntelligence(data);
    expect(result.progress.tasksCompletedThisWeek).toBe(1);
    expect(result.progress.recentSleepAverageHours).toBe(6);
    expect(result.insights.some(x => x.id === "goal-start")).toBe(true);
    expect(result.insights.some(x => x.id === "sleep-pattern")).toBe(true);
  });
  it("keeps only the latest response feedback for a chat", () => {
    const data = { ...initial, feedback: [{ chatId: "a", rating: "helpful" }, { chatId: "b", rating: "helpful" }] };
    const next = feedbackForReply(data, "a", "not-helpful");
    expect(next.filter(x => x.chatId === "a")).toHaveLength(1);
    expect(next.find(x => x.chatId === "a")?.rating).toBe("not-helpful");
  });
});


describe("Phase 3 data-group isolation", () => {
  it("does not include health goals when only personal data is shared", () => {
    const data = { ...initial, goals: [
      { id: "h", title: "Health goal", area: "Health", progress: 10 },
      { id: "p", title: "Personal goal", area: "Personal", progress: 10 },
    ] };
    const result = buildPersonalIntelligence(data, ["personal"]);
    expect(result.progress.openGoals).toBe(1);
    expect(result.nextActions).not.toContain("Start goal: Health goal");
  });
  it("includes health goals only when the health group is allowed", () => {
    const data = { ...initial, goals: [{ id: "h", title: "Health goal", area: "Health", progress: 0 }] };
    expect(buildPersonalIntelligence(data, ["health"]).progress.openGoals).toBe(1);
    expect(buildPersonalIntelligence(data, ["personal"]).progress.openGoals).toBe(0);
  });
});

import { buildProactiveBrief } from "../src/agents/proactive";

describe("Phase 4 proactive planning", () => {
  it("flags overdue work and deadline clusters without changing source records", () => {
    const before = JSON.stringify(initial);
    const start = today();
    const data = {
      ...initial,
      tasks: [
        { ...task, id: "late", title: "Late task", due: addDays(start, -1), done: false },
        { ...task, id: "due1", title: "Task one", due: addDays(start, 1), done: false },
        { ...task, id: "due2", title: "Task two", due: addDays(start, 2), done: false },
      ],
      study: [{ title: "Exam revision", due: addDays(start, 2), done: false }],
    };
    const brief = buildProactiveBrief(data, start, 7);
    expect(brief.signals.some(x => x.id === "overdue-tasks")).toBe(true);
    expect(brief.signals.some(x => x.id === "deadline-cluster")).toBe(true);
    expect(JSON.stringify(initial)).toBe(before);
  });
  it("detects same-time collisions and overloaded days", () => {
    const start = today();
    const date = addDays(start, 1);
    const data = { ...initial, tasks: Array.from({ length: 5 }, (_, i) => ({ ...task, id: String(i), title: `Task ${i}`, due: date, time: "09:00", done: false })) };
    const brief = buildProactiveBrief(data, start, 7);
    expect(brief.signals.some(x => x.id.startsWith("time-collision"))).toBe(true);
    expect(brief.signals.some(x => x.id === `busy-day-${date}`)).toBe(true);
  });
  it("does not invent warnings when records are missing", () => {
    const brief = buildProactiveBrief(initial, today(), 7);
    expect(brief.signals).toHaveLength(0);
    expect(brief.days).toHaveLength(7);
    expect(brief.limitations.length).toBeGreaterThan(0);
  });
});

import { coordinateAgents } from "../src/agents/collaboration";

describe("Phase 5 controlled agent collaboration", () => {
  it("keeps the Central Brain as sole coordinator and proposals approval-gated", () => {
    const plan = coordinateAgents(initial, "Create a balanced plan across my whole life", ["tasks", "study", "health", "money", "personal", "documents"]);
    expect(plan.coordinator).toBe("central-brain");
    expect(plan.participants.length).toBeGreaterThan(1);
    expect(plan.proposals.every(p => p.requiresApproval)).toBe(true);
    expect(plan.governance.some(x => x.includes("no direct agent-to-agent"))).toBe(true);
  });
  it("does not expose health-derived proposals when health sharing is disabled", () => {
    const data = { ...initial, checkins: [{ date: today(), sleepHours: 4, energy: 1 }] };
    const plan = coordinateAgents(data, "Coordinate health, sleep and study", ["study", "tasks"]);
    expect(plan.proposals.some(p => ["health", "sleep", "wellness", "activity"].includes(p.agentId))).toBe(false);
  });
  it("does not create side effects or modify personal records", () => {
    const before = JSON.stringify(initial);
    coordinateAgents(initial, "Coordinate my finance and study plan", ["money", "study", "tasks"]);
    expect(JSON.stringify(initial)).toBe(before);
  });
  it("keeps private relationship and prayer notes out of proposals", () => {
    const data = { ...initial, journal: [{ category: "private", note: "secret reflection" }], prayers: [{ note: "private prayer" }] };
    const plan = coordinateAgents(data, "Coordinate my relationships and spiritual routine", ["personal", "tasks"]);
    expect(JSON.stringify(plan)).not.toContain("secret reflection");
    expect(JSON.stringify(plan)).not.toContain("private prayer");
  });
});

import { buildCentralOrchestration } from "../src/agents/orchestration";

describe("Phase 6 Central Brain orchestration", () => {
  it("keeps Central Brain as sole coordinator and approval-gates recommendations", () => {
    const data = { ...initial, tasks: [{ ...task, id: "urgent-task", title: "Submit assignment", priority: "urgent" as const }], study: [{ id: "s1", title: "Revision", due: today(), done: false }] };
    const plan = buildCentralOrchestration(data, "orchestrate my day", ["tasks", "study"]);
    expect(plan.coordinator).toBe("central-brain");
    expect(plan.selected.some(x => x.id === "task:urgent-task")).toBe(true);
    expect(plan.selected.every(x => x.requiresApproval)).toBe(true);
    expect(plan.safeguards.some(x => x.includes("sole coordinator"))).toBe(true);
  });
  it("does not expose or schedule data from disabled groups and does not mutate source records", () => {
    const data = { ...initial, tasks: [{ ...task, id: "private-task", title: "Personal task" }], study: [{ id: "private-study", title: "Study note", due: today(), done: false }] };
    const before = JSON.stringify(data);
    const plan = buildCentralOrchestration(data, "plan my day", []);
    expect(plan.selected).toHaveLength(0);
    expect(JSON.stringify(data)).toBe(before);
  });
});


import { createMemory, searchMemories, normaliseMemory } from "../src/memory";
import { buildAdaptiveSummary } from "../src/adaptive";
import { resolveSpeechLanguage } from "../src/voice";
import { brainReply } from "../src/agents/engine";
import { buildMemoryContext, buildConversationContinuity, classifyKnowledge } from "../src/agents/memory";

describe("Phases 8–10 local intelligence", () => {
  it("creates, normalises and searches private/shareable memories", () => {
    const saved = createMemory("I prefer focused study in the morning", "preference", "private");
    expect(normaliseMemory(saved).scope).toBe("private");
    expect(searchMemories([saved], "morning study")[0]?.id).toBe(saved.id);
    expect(normaliseMemory({ text: "legacy memory" }).scope).toBe("private");
    expect(normaliseMemory({ text: "legacy memory" }).certainty).toBe("needs_confirmation");
    expect(normaliseMemory({ text: "legacy memory" }).allowRemoteUse).toBe(false);
  });
  it("distinguishes known, inferred and unknown information", () => {
    expect(classifyKnowledge("I prefer mornings", "user").status).toBe("known");
    expect(classifyKnowledge("Often studies in the morning", "pattern").status).toBe("inferred");
    expect(classifyKnowledge("", "assistant").status).toBe("unknown");
  });
  it("never sends private or sensitive memories to online context", () => {
    const data = { ...initial, memory: [
      { id: "private", text: "My private study goal", category: "goal", scope: "private" },
      { id: "sensitive", text: "Sensitive study information", category: "other", scope: "shareable", sensitive: true },
      { id: "share", text: "I prefer morning study sessions", category: "preference", scope: "shareable", certainty: "confirmed", allowRemoteUse: true },
    ] };
    const context = buildMemoryContext(data, "morning study", ["personal"]);
    expect(context.known.map(x => x.text)).toEqual(["I prefer morning study sessions"]);
    expect(JSON.stringify(context)).not.toContain("Sensitive study information");
    expect(JSON.stringify(context)).not.toContain("My private study goal");
  });
  it("withholds shareable memories without explicit remote consent or confirmation", () => {
    const data = { ...initial, memory: [
      { id: "no-consent", text: "Morning study is preferred", category: "preference", scope: "shareable", certainty: "confirmed", allowRemoteUse: false },
      { id: "unconfirmed", text: "Considering a new career", category: "goal", scope: "shareable", certainty: "needs_confirmation", allowRemoteUse: true },
      { id: "allowed", text: "Prefers morning revision", category: "preference", scope: "shareable", certainty: "confirmed", allowRemoteUse: true },
    ] };
    const context = buildMemoryContext(data, "morning revision", ["personal"]);
    expect(context.known.map(x => x.text)).toEqual(["Prefers morning revision"]);
    expect(JSON.stringify(context)).not.toContain("Morning study is preferred");
    expect(JSON.stringify(context)).not.toContain("Considering a new career");
  });
  it("reuses only explicitly shared conversation turns", () => {
    const data = { ...initial, chats: [
      { role: "user", content: "shared question", shared: ["online-chat", "personal"] },
      { role: "user", content: "private question", shared: [] },
    ] };
    expect(buildConversationContinuity(data, ["personal"]).map(x => x.content)).toEqual(["shared question"]);
  });
  it("lets the local Central Brain retrieve a saved memory on request", () => {
    const data = { ...initial, memory: [{ id: "m1", text: "My long-term goal is to become a nurse", category: "goal", scope: "private", createdAt: new Date().toISOString() }] };
    expect(brainReply("What do you remember about my goal?", data)).toContain("become a nurse");
  });
  it("builds adaptive observations only from logged records and explicit feedback", () => {
    const data = { ...initial, tasks: [
      { ...task, id: "t1", done: true, completedOn: today(), area: "Study", time: "07:00" },
      { ...task, id: "t2", done: true, completedOn: today(), area: "Study", time: "07:00" },
      { ...task, id: "t3", done: true, completedOn: today(), area: "Study", time: "07:00" },
    ], feedback: [{ rating: "helpful" }, { rating: "helpful" }, { rating: "not-helpful" }] };
    const summary = buildAdaptiveSummary(data);
    expect(summary.bestTaskArea).toBe("Study");
    expect(summary.preferredStartHour).toBe(7);
    expect(summary.helpful).toBe(2);
  });
  it("maps common preferred languages to speech-recognition locale tags", () => {
    expect(resolveSpeechLanguage("Malayalam", "en-US")).toBe("ml-IN");
    expect(resolveSpeechLanguage("English", "en-US")).toBe("en-IN");
    expect(resolveSpeechLanguage("", "ta-IN")).toBe("ta-IN");
  });
});

import { parseTaskRequest, detectTaskConflicts, goalToSubtasks, rescheduleOverdue, runAutomationRules } from "../src/automation";
import { buildHealthSummary } from "../src/health";
import { buildAnalytics, analyticsCsv } from "../src/analytics";

describe("Phases 11–13 integrated local features", () => {
  it("parses natural-language task requests and flags duplicates", () => {
    const parsed = parseTaskRequest("Add urgent biology revision tomorrow at 6 pm")[0];
    expect(parsed.title.toLowerCase()).toContain("biology revision");
    expect(parsed.priority).toBe("urgent");
    expect(parsed.time).toBe("18:00");
    const existing = { ...task, title: parsed.title, due: parsed.due, time: parsed.time };
    expect(detectTaskConflicts([existing], parsed)[0]?.kind).toBe("duplicate");
  });
  it("decomposes goals and only reschedules overdue open tasks", () => {
    expect(goalToSubtasks("Finish course", "Study")).toHaveLength(3);
    const overdue = { ...task, id: "old", due: "2020-01-01", done: false };
    const completed = { ...task, id: "done", due: "2020-01-01", done: true };
    const result = rescheduleOverdue([overdue, completed]);
    expect(result.find(x=>x.id==="old")?.due).toBe(today());
    expect(result.find(x=>x.id==="done")?.due).toBe("2020-01-01");
  });
  it("summarises health only from entered logs", () => {
    const data = { ...initial, activityLogs: [{date:today(),minutes:25}], sleepLogs: [{date:today(),hours:7,quality:"Good"}], hydration: [{date:today(),glasses:2}] };
    const summary = buildHealthSummary(data);
    expect(summary.workoutMinutesThisWeek).toBe(25);
    expect(summary.sleepAverageHours).toBe(7);
    expect(summary.sleepQualityEntries).toBe(1);
    expect(summary.waterToday).toBe(2);
  });
  it("uses the latest detailed sleep entry once per date instead of duplicating legacy check-ins", () => {
    const data = { ...initial, checkins: [{date:today(),sleepHours:5}], sleepLogs: [{date:today(),hours:7,quality:"Good"},{date:today(),hours:6,quality:"Poor"}] };
    const summary = buildHealthSummary(data);
    const report = buildAnalytics(data,"daily");
    expect(summary.sleepAverageHours).toBe(7);
    expect(summary.sleepQualityEntries).toBe(1);
    expect(report.sleepAverageHours).toBe(7);
    expect(report.sleepQualityEntries).toBe(1);
  });
  it("builds period analytics and CSV from stored data", () => {
    const data = { ...initial, tasks: [{...task,done:true,completedOn:today()}], activityLogs: [{date:today(),minutes:30}], sleepLogs: [{date:today(),hours:7,quality:"Good"}] };
    const report = buildAnalytics(data,"daily");
    expect(report.tasksCompleted).toBe(1);
    expect(report.activityMinutes).toBe(30);
    expect(report.sleepAverageHours).toBe(7);
    expect(report.sleepQualityEntries).toBe(1);
    expect(analyticsCsv(data,"daily")).toContain('"Tasks completed","1"');
  });
});


describe("integrated workspace safeguards", () => {
  it("keeps exactly three unique primary destinations and all 17 agents unique", () => {
    // The primary navigation contract is AI Companion, My Life, and Settings.
    // Secondary pages remain reachable within the workspace, not as top-level destinations.
    expect(NAV).toHaveLength(3);
    expect(new Set(NAV.map(([id]) => id)).size).toBe(3);
    expect(AGENTS).toHaveLength(17);
    expect(new Set(AGENTS.map(agent => agent.id)).size).toBe(17);
  });

  it("creates overdue approval requests once per day without changing due dates", () => {
    const overdue = { ...task, id: "overdue-a", due: addDays(today(), -2), done: false };
    const data = { ...initial, tasks: [overdue], automationRules: [{ id: "rule-a", name: "Review overdue", trigger: "overdue", enabled: true }] };
    const first = runAutomationRules(data);
    expect(first.events).toHaveLength(1);
    expect(first.events[0].status).toBe("suggested");
    expect(first.tasks[0].due).toBe(overdue.due);
    const second = runAutomationRules({ ...data, tasks: first.tasks });
    expect(second.events).toHaveLength(0);
  });

  it("exports analytics using hydration and meal records without inventing missing values", () => {
    const data = { ...initial, hydration: [{ id: "w1", date: today(), glasses: 3 }], meals: [{ id: "m1", date: today(), name: "Lunch" }] };
    const report = buildAnalytics(data, "daily");
    expect(report.hydrationGlasses).toBe(3);
    expect(report.mealsLogged).toBe(1);
    expect(report.sleepAverageHours).toBeNull();
    expect(report.sleepQualityEntries).toBe(0);
    expect(analyticsCsv(data, "daily")).toContain("Hydration glasses logged");
  });
});


describe("Phase 1 voice language handling", () => {
  it("detects Tamil, Malayalam and Hindi scripts for spoken replies", () => {
    expect(detectSpeechLanguage("வணக்கம்")).toBe("ta-IN");
    expect(detectSpeechLanguage("നമസ്കാരം")).toBe("ml-IN");
    expect(detectSpeechLanguage("नमस्ते")).toBe("hi-IN");
  });
  it("uses the preferred language when one is selected", () => {
    expect(resolveSpeechLanguage("Tamil")).toBe("ta-IN");
    expect(resolveSpeechLanguage("Hindi")).toBe("hi-IN");
    expect(resolveSpeechLanguage("Auto detect", "ml-IN")).toBe("ml-IN");
  });
});


describe("Phase 3 proactive intelligence", () => {
  it("creates morning, evening and weekly guided check-ins from recorded data", () => {
    const data = { ...initial, tasks: [{ ...task, title: "Prepare assignment", due: today() }] };
    expect(buildProactiveConversation(data, "morning")).toContain("Prepare assignment");
    expect(buildProactiveConversation(data, "evening")).toContain("unfinished");
    expect(buildProactiveConversation(data, "weekly")).toContain("weekly life review");
  });
  it("summarises recorded progress without inventing completed tasks", () => {
    const dashboard = buildProactiveDashboard({ ...initial, tasks: [{ ...task, done: true, completedOn: today() }] });
    expect(dashboard.doneToday).toBe(1);
    expect(dashboard.openToday).toBe(0);
  });
  it("schedules morning, evening and weekly notifications when enabled", () => {
    const reminders = buildReminders(initial, new Date("2026-12-29T06:00:00"));
    expect(reminders.find(x => x.id === reminderId("proactive:morning"))?.extra?.proactiveKind).toBe("morning");
    expect(reminders.find(x => x.id === reminderId("proactive:evening"))?.extra?.proactiveKind).toBe("evening");
    expect(reminders.find(x => x.id === reminderId("proactive:weekly"))?.extra?.proactiveKind).toBe("weekly");
  });
  it("does not schedule proactive notifications when disabled", () => {
    const reminders = buildReminders({ ...initial, settings: { ...initial.settings, proactiveEnabled: false } }, new Date("2026-12-29T06:00:00"));
    expect(reminders.some(x => x.extra?.proactiveKind)).toBe(false);
  });
});

import { classifyLifeAction, proposeLifeAction, executeLifeAction, undoLifeAction } from "../src/autonomy";

describe("Phase 4 permission-controlled life actions", () => {
  it("classifies routine task creation as autonomous and sensitive actions as prohibited", () => {
    expect(classifyLifeAction("task.create").level).toBe("autonomous");
    expect(classifyLifeAction("make a payment", "transfer money").level).toBe("prohibited");
    expect(classifyLifeAction("change medication", "change dosage").level).toBe("prohibited");
  });
  it("executes a local task action and supports undo", () => {
    const action = proposeLifeAction("task.create", { title: "Revise biology", due: today() });
    const next = executeLifeAction(initial, action, false);
    expect(next.tasks.some(x => x.title === "Revise biology")).toBe(true);
    expect(next.actionHistory).toHaveLength(1);
    const restored = undoLifeAction(next, next.actionHistory[0].id);
    expect(restored.tasks.some(x => x.title === "Revise biology")).toBe(false);
    expect(restored.actionHistory[0].undoneAt).toBeTruthy();
  });
  it("requires approval for restricted changes", () => {
    const action = proposeLifeAction("goal.create", { title: "Learn Python", area: "Career" });
    expect(() => executeLifeAction(initial, action, false)).toThrow(/approval/i);
    const next = executeLifeAction(initial, action, true);
    expect(next.goals.some((x: any) => x.title === "Learn Python")).toBe(true);
  });
  it("blocks unsupported or prohibited actions without mutating data", () => {
    const action = proposeLifeAction("payment.send", { title: "Send money" });
    expect(action.status).toBe("blocked");
    expect(() => executeLifeAction(initial, action, true)).toThrow();
    expect(initial.tasks).toHaveLength(2);
  });
});


describe("Phase 1 reminder reliability", () => {
  it("uses stable task notification IDs and routes task reminders to the planner", () => {
    // Keep the fixture anchored to the same clock passed to buildReminders.
    // Using today() here makes the test depend on the CI runner's real date and
    // can accidentally exercise the multi-occurrence recurring-reminder branch.
    const now = new Date("2026-01-01T00:00:00");
    const data = { ...initial, settings: { ...initial.settings, notifications: true, proactiveEnabled: false }, tasks: [{ ...task, id: "phase1-task", repeat: "None", remind: true, due: "2026-01-02" }], medications: [] };
    const reminders = buildReminders(data, now);
    const repeatedBuild = buildReminders(data, now);
    expect(reminders[0].id).toBe(reminderId("task:phase1-task"));
    expect(repeatedBuild[0].id).toBe(reminders[0].id);
    expect(reminders[0].extra).toMatchObject({ kind: "task", taskId: "phase1-task" });
    expect(reminders[0].channelId).toBe("life_os_reminders");
  });
});
