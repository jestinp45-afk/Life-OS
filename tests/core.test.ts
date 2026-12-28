import { describe, expect, it } from "vitest";
import { addDays, toDateTime, today } from "../src/dates";
import { toggleTask } from "../src/tasks";
import { total } from "../src/util";
import { extract } from "../src/extract";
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

import { AGENT_REGISTRY, KNOWLEDGE_SOURCES, getAgentProfile } from "../src/agents/registry";
import { routeMessage, validateAgentId } from "../src/agents/router";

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
import { initial } from "../src/data";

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
