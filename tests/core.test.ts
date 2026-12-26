import { describe, expect, it } from "vitest";
import { addDays, toDateTime, today } from "../src/dates";
import { toggleTask } from "../src/tasks";
import { total } from "../src/util";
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
