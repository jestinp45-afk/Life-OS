import { describe, expect, it } from "vitest";
import { isOpportunityDeadlinePassed, matchesOpportunityFilters, opportunityReminderTime } from "../src/opportunityUtils";
import type { AutonomyAlert } from "../src/types";

const alert: AutonomyAlert = {
  id: "one", manager: "information", kind: "opportunity", title: "Global Youth Health Summit",
  summary: "International public-health gathering for young leaders", url: "https://example.org/summit",
  publisher: "Official organiser", retrievedAt: "2026-12-31T00:00:00.000Z", managerStatus: "partially-verified",
  centralStatus: "partially-verified", limitations: [], createdAt: "2026-12-31T00:00:00.000Z",
  details: { categories: ["summits-forums", "health-humanitarian"], country: "Online / Global", organiser: "Official organiser", eligibility: "Youth delegates", applicationStatus: "unknown" },
};

describe("Phase 3 Global Opportunities filters", () => {
  it("matches categories", () => expect(matchesOpportunityFilters(alert,{category:"health-humanitarian"})).toBe(true));
  it("excludes records outside a selected category", () => expect(matchesOpportunityFilters(alert,{category:"volunteering"})).toBe(false));
  it("searches title, organiser, country and eligibility", () => expect(matchesOpportunityFilters(alert,{query:"youth delegates"})).toBe(true));
  it("only includes saved records in the saved view", () => {
    expect(matchesOpportunityFilters(alert,{savedOnly:true,savedIds:["one"]})).toBe(true);
    expect(matchesOpportunityFilters(alert,{savedOnly:true,savedIds:[]})).toBe(false);
  });
  it("treats date-only deadlines as inclusive of the local day and timestamp deadlines precisely", () => {
    const now=Date.parse("2026-12-31T12:00:00.000Z");
    expect(isOpportunityDeadlinePassed("2026-12-29T00:00:00.000Z",now)).toBe(true);
    expect(isOpportunityDeadlinePassed("2026-12-31T00:00:00.000Z",now)).toBe(true);
    expect(isOpportunityDeadlinePassed("not-a-date",now)).toBe(false);
  });
  it("schedules reminders before a confirmed deadline and rejects expired dates", () => {
    const now=new Date(2026,11,29,10,0,0);
    const before=opportunityReminderTime("2026-12-31",now);
    expect(before?.getFullYear()).toBe(2026);
    expect(before?.getMonth()).toBe(11);
    expect(before?.getDate()).toBe(30);
    expect(before?.getHours()).toBe(9);
    expect(opportunityReminderTime("2026-12-28",now)).toBeNull();
  });
});
