import { describe, expect, it } from "vitest";
import { AGENTS, initial } from "../src/data";
import {
  AGENT_ONBOARDING_QUESTIONS,
  CORE_ONBOARDING_QUESTIONS,
  ONBOARDING_AGENT_IDS,
  classifyOnboardingControl,
  createInitialOnboardingState,
  createInitialPersonalProfile,
  extractExplicitCoreFacts,
  getNextOnboardingQuestion,
  getNextSkippedQuestion,
  getOnboardingQuestion,
  languageSettings,
  makeProfileFact,
  normaliseOnboardingState,
  onboardingQuestionCount,
  normalisePersonalProfile,
  resolveOnboardingLanguage,
  selectedAgentsFromAnswer, setProfileConsent, recordProfileConsent, parseExplicitProfileUpdate, parseExplicitAgentProfileUpdate, queueProfileChange, resolveProfileChange, buildProfileQualityReport, getStaleProfileFacts, reviewProfileFact, deleteProfileFact, isProfileChangeStale, isSafeProfileValue,
} from "../src/onboarding";
import { buildMemoryContext } from "../src/agents/memory";
import type { Data } from "../src/types";

function completeCore() {
  const state = createInitialOnboardingState();
  state.consent = "accepted";
  state.status = "in_progress";
  state.completedQuestionIds = CORE_ONBOARDING_QUESTIONS.map(question => question.id);
  return state;
}

describe("Phase 5 guided voice onboarding", () => {
  it("maps all 17 existing specialist agents exactly once", () => {
    expect(ONBOARDING_AGENT_IDS).toEqual(AGENTS.map(agent => agent.id));
    expect(AGENT_ONBOARDING_QUESTIONS).toHaveLength(17);
    expect(new Set(AGENT_ONBOARDING_QUESTIONS.map(question => question.agentId)).size).toBe(17);
    expect(AGENT_ONBOARDING_QUESTIONS.map(question => question.agentId).sort()).toEqual([...ONBOARDING_AGENT_IDS].sort());
  });

  it("starts with the preferred-name question and advances one question at a time", () => {
    const state = createInitialOnboardingState();
    const profile = createInitialPersonalProfile();
    expect(getNextOnboardingQuestion(state, profile)?.id).toBe("preferred-name");
    state.completedQuestionIds.push("preferred-name");
    expect(getNextOnboardingQuestion(state, profile)?.id).toBe("preferred-language");
  });

  it("does not repeat profile fields that are already confirmed from earlier app data", () => {
    const state = createInitialOnboardingState();
    const profile = createInitialPersonalProfile();
    profile.facts.preferredName = makeProfileFact("Alex", "user_text");
    profile.facts.goals = makeProfileFact("Finish my studies", "user_text");
    expect(getNextOnboardingQuestion(state, profile)?.id).toBe("preferred-language");
    expect(onboardingQuestionCount(profile)).toBe(CORE_ONBOARDING_QUESTIONS.length - 2);
  });

  it("asks only for agent areas the user selected", () => {
    const state = completeCore();
    const profile = createInitialPersonalProfile();
    profile.selectedAgents = ["study", "health"];
    expect(getNextOnboardingQuestion(state, profile)?.id).toBe("consent-health");
    profile.consents.health = true;
    expect(getNextOnboardingQuestion(state, profile)?.id).toBe("agent-health");
    state.completedQuestionIds.push("agent-health");
    expect(getNextOnboardingQuestion(state, profile)?.id).toBe("agent-study");
  });

  it("never opens a sensitive agent question without the matching consent", () => {
    const state = completeCore();
    const profile = createInitialPersonalProfile();
    profile.selectedAgents = ["health"];
    profile.consents.health = false;
    expect(getNextOnboardingQuestion(state, profile)).toBeNull();
    profile.consents.health = null;
    state.skippedQuestionIds.push("consent-health");
    expect(getNextOnboardingQuestion(state, profile)).toBeNull();
  });

  it("recognises multilingual consent and pause controls", () => {
    expect(classifyOnboardingControl("Yes, please.")).toBe("yes");
    expect(classifyOnboardingControl("No thanks")).toBe("no");
    expect(classifyOnboardingControl("No, I do not want to share that")).toBe("no");
    expect(classifyOnboardingControl("വേണ്ട")).toBe("no");
    expect(classifyOnboardingControl("not now")).toBe("later");
    expect(classifyOnboardingControl("stop onboarding")).toBe("stop");
    expect(classifyOnboardingControl("ഒഴിവാക്കുക")).toBe("skip");
    expect(classifyOnboardingControl("ஆம்")).toBe("yes");
    expect(classifyOnboardingControl("नहीं")).toBe("no");
  });

  it("detects the four supported language scripts and configures matching speech locales", () => {
    expect(resolveOnboardingLanguage("മലയാളം")).toBe("ml");
    expect(resolveOnboardingLanguage("தமிழ்")).toBe("ta");
    expect(resolveOnboardingLanguage("हिन्दी")).toBe("hi");
    expect(resolveOnboardingLanguage("English")).toBe("en");
    expect(resolveOnboardingLanguage("Tamil")).toBe("ta");
    expect(resolveOnboardingLanguage("Hindi")).toBe("hi");
    expect(resolveOnboardingLanguage("Malayalam")).toBe("ml");
    expect(languageSettings("ml")).toEqual({ label: "Malayalam", input: "ml-IN", output: "ml" });
    expect(languageSettings("ta").input).toBe("ta-IN");
  });

  it("extracts only clearly signposted extra facts from a longer answer", () => {
    expect(extractExplicitCoreFacts("I live in Kollam and I am studying BSc Nursing at college. I usually study at night.")).toEqual({
      location: "Kollam",
      currentStudyWork: "BSc Nursing at college",
      routine: "study at night",
    });
    expect(extractExplicitCoreFacts("I like music and reading")).toEqual({ interests: "music and reading" });
  });

  it("preserves interrupted progress and provenance through normalisation", () => {
    const state = normaliseOnboardingState({
      status: "in_progress", consent: "accepted", currentQuestionId: "agent-study",
      askedQuestionIds: ["preferred-name", "agent-study"], completedQuestionIds: ["preferred-name"],
    });
    expect(state.status).toBe("in_progress");
    expect(state.currentQuestionId).toBe("agent-study");
    expect(state.completedQuestionIds).toContain("preferred-name");
    const profile = normalisePersonalProfile({ facts: { goals: makeProfileFact("Complete my course", "user_voice") }, selectedAgents: ["study", "bogus"] });
    expect(profile.facts.goals.source).toBe("user_voice");
    expect(profile.selectedAgents).toEqual(["study"]);
  });

  it("does not re-prompt a skipped question after a returning follow-up is answered", () => {
    const state = completeCore();
    state.status = "completed";
    state.skippedQuestionIds = ["agent-study"];
    const profile = createInitialPersonalProfile();
    profile.selectedAgents = ["study"];
    expect(getNextSkippedQuestion(state, profile)).toBe("agent-study");
    state.completedQuestionIds.push("agent-study");
    state.skippedQuestionIds = state.skippedQuestionIds.filter(id => id !== "agent-study");
    expect(getNextSkippedQuestion(state, profile)).toBeUndefined();
  });

  it("does not offer the same skipped question again after the user skips its returning follow-up", () => {
    const state = completeCore();
    state.status = "completed";
    state.skippedQuestionIds = ["agent-study"];
    state.mode = "returning";
    const profile = createInitialPersonalProfile();
    profile.selectedAgents = ["study"];
    expect(getNextSkippedQuestion(state, profile)).toBe("agent-study");
    state.skippedQuestionIds = state.skippedQuestionIds.filter(id => id !== "agent-study");
    expect(getNextSkippedQuestion(state, profile)).toBeUndefined();
  });

  it("keeps profile facts local unless Personal sharing is enabled and gates sensitive facts by domain consent", () => {
    const data = structuredClone(initial) as Data;
    data.personalProfile = createInitialPersonalProfile();
    data.personalProfile.facts.preferredName = makeProfileFact("Alex", "user_voice", { allowedAgents: ["health"], allowRemoteUse: true });
    data.personalProfile.selectedAgents = ["health", "finance"];
    data.personalProfile = setProfileConsent(data.personalProfile, "health", true);
    data.personalProfile = setProfileConsent(data.personalProfile, "finance", true);
    data.personalProfile.agentProfiles.health = { healthContext: makeProfileFact("Accessibility context", "user_voice", { sensitive: true, consentKey: "health", agentId: "health", allowRemoteUse: true }) };
    data.personalProfile.agentProfiles.finance = { financialGoals: makeProfileFact("Save monthly", "user_text", { sensitive: true, consentKey: "finance", agentId: "finance", allowRemoteUse: true }) };
    data.settings.share.personal = false;
    expect(buildMemoryContext(data, "help me plan", ["health", "money"], ["health", "finance"]).known).toHaveLength(0);
    data.settings.share.personal = true;
    const withHealth = buildMemoryContext(data, "health support", ["health"], ["health"]);
    expect(withHealth.known.some((item: any) => item.field === "preferredName")).toBe(true);
    expect(withHealth.known.some((item: any) => item.field === "health.healthContext")).toBe(true);
    expect(withHealth.known.some((item: any) => item.field === "finance.financialGoals")).toBe(false);
  });

  it("migrates legacy profile facts as confirmed local-only facts with retention and access metadata", () => {
    const profile = normalisePersonalProfile({ facts: { location: { value: "Kollam", source: "user_voice", confirmationStatus: "confirmed" } } });
    expect(profile.schemaVersion).toBe(3);
    expect(profile.facts.location.value).toBe("Kollam");
    expect(profile.facts.location.access.allowCentralBrain).toBe(true);
    expect(profile.facts.location.access.allowRemoteUse).toBe(false);
    expect(profile.facts.location.retentionPolicy).toBe("until_deleted");
  });

  it("requires per-fact remote permission, agent scope, group permission and Personal sharing", () => {
    const data = structuredClone(initial) as Data;
    data.personalProfile = createInitialPersonalProfile();
    data.personalProfile.selectedAgents = ["study"];
    data.personalProfile.facts.currentStudyWork = makeProfileFact("BSc Nursing", "user_text", { allowedAgents: ["study"], allowRemoteUse: true });
    data.settings.share.personal = true;
    expect(buildMemoryContext(data, "study plan", ["study", "tasks"], ["study"]).known.some((row: any) => row.field === "currentStudyWork")).toBe(true);
    expect(buildMemoryContext(data, "study plan", ["study", "tasks"], ["career"]).known.some((row: any) => row.field === "currentStudyWork")).toBe(false);
    data.settings.share.personal = false;
    expect(buildMemoryContext(data, "study plan", ["study", "tasks"], ["study"]).known.some((row: any) => row.field === "currentStudyWork")).toBe(false);
  });

  it("revokes sensitive remote use immediately and keeps the data local", () => {
    const data = structuredClone(initial) as Data;
    data.personalProfile = createInitialPersonalProfile();
    data.personalProfile.selectedAgents = ["health"];
    data.personalProfile = setProfileConsent(data.personalProfile, "health", true);
    data.personalProfile.agentProfiles.health = { healthContext: makeProfileFact("Accessibility needs", "user_text", { sensitive: true, consentKey: "health", agentId: "health", allowRemoteUse: true }) };
    data.settings.share.personal = true;
    const revoked = setProfileConsent(data.personalProfile, "health", false);
    expect(revoked.agentProfiles.health?.healthContext?.value).toBe("Accessibility needs");
    expect(revoked.agentProfiles.health?.healthContext?.access.allowRemoteUse).toBe(false);
    data.personalProfile = revoked;
    expect(buildMemoryContext(data, "health support", ["health"], ["health"]).known.some((row: any) => row.field === "health.healthContext")).toBe(false);
  });

  it("parses only explicit profile corrections and asks before replacing confirmed facts", () => {
    const profile = createInitialPersonalProfile();
    profile.facts.location = makeProfileFact("Kollam", "user_text");
    expect(parseExplicitProfileUpdate("I moved to Chennai.")).toEqual({ field: "location", value: "Chennai" });
    expect(parseExplicitProfileUpdate("I feel happy today")).toBeNull();
    const result = queueProfileChange(profile, { field: "location", value: "Chennai" }, "user_voice");
    expect(result.changed).toBe(false);
    expect(result.proposal?.value).toBe("Chennai");
    expect(result.profile.facts.location.value).toBe("Kollam");
    const accepted = resolveProfileChange(result.profile, result.proposal!.id, true);
    expect(accepted.facts.location.value).toBe("Chennai");
    expect(accepted.pendingChanges).toHaveLength(0);
  });

  it("rejects a proposed change without altering the confirmed value", () => {
    const profile = createInitialPersonalProfile();
    profile.facts.goals = makeProfileFact("Finish my course", "user_text");
    const result = queueProfileChange(profile, { field: "goals", value: "Find a nursing job" }, "user_text");
    const rejected = resolveProfileChange(result.profile, result.proposal!.id, false);
    expect(rejected.facts.goals.value).toBe("Finish my course");
    expect(rejected.pendingChanges).toHaveLength(0);
  });

  it("removes expired and session-only facts while preserving valid retention", () => {
    const profile = normalisePersonalProfile({ facts: {
      expired: { value: "old", retentionPolicy: "expires", expiresAt: "2020-01-01T00:00:00.000Z" },
      session: { value: "temporary", retentionPolicy: "session_only" },
      kept: { value: "keep" },
    } });
    expect(profile.facts.expired).toBeUndefined();
    expect(profile.facts.session).toBeUndefined();
    expect(profile.facts.kept.retentionPolicy).toBe("until_deleted");
  });


  it("keeps a bounded consent audit trail for grants, denials and revocations", () => {
    let profile = createInitialPersonalProfile();
    profile = recordProfileConsent(profile, "health", "granted");
    profile = recordProfileConsent(profile, "health", "revoked");
    expect(profile.consentHistory.health.map(event => event.status)).toEqual(["granted", "revoked"]);
    const restored = normalisePersonalProfile(profile);
    expect(restored.consentHistory.health).toHaveLength(2);
    expect(restored.consentRecords.health.status).toBe("revoked");
  });

  it("does not send legacy settings.profile fields around fact-level sharing controls", () => {
    const data = structuredClone(initial) as Data;
    data.personalProfile = createInitialPersonalProfile();
    data.settings.share.personal = true;
    data.settings.profile.goals = "Private goal not permitted for remote use";
    const packet = buildMemoryContext(data, "help me plan", ["personal", "tasks"], []);
    expect(JSON.stringify(packet)).not.toContain("Private goal not permitted for remote use");
  });

  it("preserves the explicit legacy-migration completion marker after profile deletion", () => {
    const deletedProfile = { ...createInitialPersonalProfile(), legacyMigrationComplete: true };
    const restored = normalisePersonalProfile(deletedProfile);
    expect(restored.legacyMigrationComplete).toBe(true);
    expect(Object.keys(restored.facts)).toHaveLength(0);
  });

  it("reports pending confirmations, consent gaps and selected-agent coverage", () => {
    const profile = createInitialPersonalProfile();
    profile.selectedAgents = ["study", "health"];
    profile.facts.preferredName = makeProfileFact("Alex", "user_text", { confirmed: false });
    profile.agentProfiles.health = { healthContext: makeProfileFact("Context", "user_text", { sensitive: true, consentKey: "health", agentId: "health" }) };
    const report = buildProfileQualityReport(profile);
    expect(report.pending).toBeGreaterThan(0);
    expect(report.issues.some(issue => issue.includes("sensitive fact"))).toBe(true);
    expect(report.issues.some(issue => issue.includes("selected specialist"))).toBe(true);
  });

});

describe("Phase 5E-H profile architecture, progressive review and privacy", () => {
  it("upgrades older profiles into one v3 profile model without enabling remote sharing", () => {
    const migrated = normalisePersonalProfile({
      schemaVersion: 2,
      facts: { preferredName: { value: "Alex", source: "user_voice", updatedAt: "2026-01-01T00:00:00.000Z" } },
      agentProfiles: { study: { course: { value: "Nursing", source: "authorised_integration" } } },
    });
    expect(migrated.schemaVersion).toBe(3);
    expect(migrated.facts.preferredName.createdAt).toBe("2026-01-01T00:00:00.000Z");
    expect(migrated.facts.preferredName.access.allowRemoteUse).toBe(false);
    expect(migrated.agentProfiles.study?.course.confirmationStatus).toBe("pending");
    expect(migrated.auditTrail).toEqual([]);
  });

  it("keeps a bounded value-free profile activity log for creation, edits and deletion", () => {
    let profile = createInitialPersonalProfile();
    profile = { ...profile, facts: { preferredName: makeProfileFact("Alex", "user_text") } };
    profile = deleteProfileFact(profile, "preferredName");
    expect(profile.facts.preferredName).toBeUndefined();
    expect(profile.auditTrail.at(-1)?.action).toBe("fact_deleted");
    expect(JSON.stringify(profile.auditTrail)).not.toContain("Alex");
    for (let index = 0; index < 220; index += 1) {
      profile = { ...profile, auditTrail: [...profile.auditTrail, { id: `event-${index}`, action: "fact_reviewed", actor: "user", at: new Date().toISOString(), field: "goals" }] };
    }
    const restored = normalisePersonalProfile(profile);
    expect(restored.auditTrail).toHaveLength(200);
  });

  it("marks old confirmed facts stale and updates their review timestamp without changing the value", () => {
    const oldDate = "2025-01-01T00:00:00.000Z";
    const profile = normalisePersonalProfile({ facts: { location: { value: "Kollam", source: "user_text", confirmationStatus: "confirmed", createdAt: oldDate, updatedAt: oldDate, confirmedAt: oldDate, lastReviewedAt: oldDate } } });
    const now = Date.parse("2026-01-01T00:00:00.000Z");
    expect(getStaleProfileFacts(profile, 180, now)).toHaveLength(1);
    const reviewed = reviewProfileFact(profile, "location", undefined, "2026-01-01T00:00:00.000Z");
    expect(getStaleProfileFacts(reviewed, 180, now)).toHaveLength(0);
    expect(reviewed.facts.location.value).toBe("Kollam");
    expect(reviewed.auditTrail.at(-1)?.action).toBe("fact_reviewed");
  });

  it("prevents an old pending change from overwriting a newer confirmed profile edit", () => {
    const profile = createInitialPersonalProfile();
    profile.facts.location = makeProfileFact("Kollam", "user_text");
    const proposalResult = queueProfileChange(profile, { field: "location", value: "Chennai" }, "user_voice");
    const proposal = proposalResult.proposal!;
    const newerFact = makeProfileFact("Kottarakkara", "user_text");
    newerFact.revision = (proposalResult.profile.facts.location.revision || 1) + 1;
    newerFact.updatedAt = proposalResult.profile.facts.location.updatedAt;
    const newer = { ...proposalResult.profile, facts: { ...proposalResult.profile.facts, location: newerFact } };
    expect(isProfileChangeStale(newer, proposal)).toBe(true);
    const attempted = resolveProfileChange(newer, proposal.id, true);
    expect(attempted.facts.location.value).toBe("Kottarakkara");
    expect(attempted.pendingChanges).toHaveLength(0);
    expect(attempted.auditTrail.at(-1)?.action).toBe("profile_conflict");
  });

  it("never auto-confirms integration-sourced profile facts or permits their remote use by default", () => {
    const profile = normalisePersonalProfile({ facts: { city: { value: "Chennai", source: "authorised_integration", access: { allowRemoteUse: true, allowedAgents: ["routine"], allowedGroups: ["tasks"] } } } });
    expect(profile.facts.city.confirmationStatus).toBe("pending");
    expect(profile.facts.city.access.allowRemoteUse).toBe(false);
  });

  it("does not include profile facts in a multi-agent request unless every selected agent is allowed", () => {
    const data = structuredClone(initial) as Data;
    data.personalProfile = createInitialPersonalProfile();
    data.personalProfile.selectedAgents = ["study", "health"];
    data.personalProfile.facts.course = makeProfileFact("Nursing", "user_text", { allowedAgents: ["study"], allowRemoteUse: true });
    data.settings.share.personal = true;
    expect(buildMemoryContext(data, "help me plan", ["study", "tasks", "health"], ["study", "health"]).known.some((row: any) => row.field === "course")).toBe(false);
    expect(buildMemoryContext(data, "help me study", ["study", "tasks"], ["study"]).known.some((row: any) => row.field === "course")).toBe(true);
  });

  it("blocks credential-like or government-ID values from structured profile storage", () => {
    expect(isSafeProfileValue("I study nursing at college")).toBe(true);
    expect(isSafeProfileValue("My password is hunter2")).toBe(false);
    expect(isSafeProfileValue("OTP: 123456")).toBe(false);
    expect(isSafeProfileValue("My card number is 4111111111111111")).toBe(false);
    expect(queueProfileChange(createInitialPersonalProfile(), { field: "goals", value: "My password is hunter2" }, "user_text").changed).toBe(false);
  });

  it("recognises explicit specialist-profile updates and protects confirmed agent facts", () => {
    const update = parseExplicitAgentProfileUpdate("Update my sleep schedule to 10:30 PM");
    expect(update).toEqual({ field: "sleepSchedule", agentId: "sleep", value: "10:30 PM" });
    let profile = createInitialPersonalProfile();
    profile.selectedAgents = ["sleep"];
    // Sleep information is sensitive and is not collected without health consent.
    expect(queueProfileChange(profile, update!, "user_text").changed).toBe(false);
    profile = recordProfileConsent(profile, "health", "granted");
    profile.agentProfiles.sleep = { sleepSchedule: makeProfileFact("10:00 PM", "user_text", { agentId: "sleep", sensitive: true, consentKey: "health" }) };
    const queued = queueProfileChange(profile, update!, "user_voice");
    expect(queued.changed).toBe(false);
    expect(queued.proposal?.agentId).toBe("sleep");
    expect(queued.profile.agentProfiles.sleep?.sleepSchedule.value).toBe("10:00 PM");
    const accepted = resolveProfileChange(queued.profile, queued.proposal!.id, true);
    expect(accepted.agentProfiles.sleep?.sleepSchedule.value).toBe("10:30 PM");
    expect(accepted.agentProfiles.sleep?.sleepSchedule.sensitivity).toBe("sensitive");
    expect(accepted.agentProfiles.sleep?.sleepSchedule.consentKey).toBe("health");
  });

  it("prevents a different signed-in account from receiving local profile facts or personal memories", () => {
    const data = structuredClone(initial) as Data;
    data.personalProfile = createInitialPersonalProfile();
    data.personalProfile.ownerAccountId = "account-a";
    data.personalProfile.facts.location = makeProfileFact("Kollam", "user_text", { allowedAgents: ["routine"], allowedGroups: ["personal"], allowRemoteUse: true });
    data.settings.share.personal = true;
    data.memory = [{ id: "m1", text: "Private family preference", category: "preference", scope: "shareable", sensitive: false, certainty: "confirmed", allowRemoteUse: true } as any];
    expect(buildMemoryContext(data, "help me plan", ["personal"], ["routine"], "account-b").known).toHaveLength(0);
    expect(buildMemoryContext(data, "help me plan", ["personal"], ["routine"], "account-b").unknown[0]).toContain("not linked");
    expect(buildMemoryContext(data, "help me plan", ["personal"], ["routine"], "account-a").known.some((row: any) => row.field === "location")).toBe(true);
  });

  it("discards proposals if their source is not a direct user statement or their expiry has passed", () => {
    const imported = normalisePersonalProfile({ pendingChanges: [{ id: "external", field: "location", value: "Kollam", source: "authorised_integration", createdAt: "2026-01-01T00:00:00.000Z", expiresAt: "2027-01-01T00:00:00.000Z" }] });
    expect(imported.pendingChanges).toHaveLength(0);
    const profile = createInitialPersonalProfile();
    profile.facts.location = makeProfileFact("Kollam", "user_text");
    const queued = queueProfileChange(profile, { field: "location", value: "Chennai" }, "user_text");
    const expired = { ...queued.profile, pendingChanges: queued.profile.pendingChanges.map(item => ({ ...item, expiresAt: "2020-01-01T00:00:00.000Z" })) };
    const rejected = resolveProfileChange(expired, queued.proposal!.id, true);
    expect(rejected.facts.location.value).toBe("Kollam");
    expect(rejected.pendingChanges).toHaveLength(0);
  });

  it("reports stale facts, pending changes and unanswered checklist items as quality issues", () => {
    const oldDate = "2025-01-01T00:00:00.000Z";
    const profile = normalisePersonalProfile({
      facts: { routine: { value: "Morning study", source: "user_text", confirmationStatus: "confirmed", createdAt: oldDate, updatedAt: oldDate, confirmedAt: oldDate, lastReviewedAt: oldDate } },
      pendingChanges: [{ id: "proposal-1", field: "routine", value: "Evening study", source: "user_text", createdAt: "2026-01-01T00:00:00.000Z", expiresAt: "2027-01-01T00:00:00.000Z", baseUpdatedAt: oldDate }],
    });
    const onboarding = createInitialOnboardingState();
    onboarding.skippedQuestionIds = ["study-work"];
    const report = buildProfileQualityReport(profile, onboarding);
    expect(report.stale).toBe(1);
    expect(report.pending).toBe(1);
    expect(report.skipped).toBe(1);
    expect(report.issues.some(issue => issue.includes("not been reviewed"))).toBe(true);
    expect(report.issues.some(issue => issue.includes("were skipped"))).toBe(true);
  });
});

