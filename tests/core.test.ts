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
