import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { initial } from "./data";
import { today } from "./dates";
import { deriveKey, newSalt, openBox, seal, type Box } from "./crypto";
import type { Data } from "./types";
import { sanitiseBrainRunHistory } from "./brain/trace";
import { makeProfileFact, normaliseOnboardingState, normalisePersonalProfile } from "./onboarding";

const KEY = "life-os-data-v1";
const VAULT = "life-os-vault-v1";

// Fills in missing lists and tidies values saved by the earlier version.
export function normalize(raw: any): Data {
  const d: any = { ...initial, ...raw, settings: { ...initial.settings, ...(raw?.settings || {}) } };
  const old = raw?.settings || {};
  d.settings.profile = { ...initial.settings.profile, ...old.profile };
  const personalProfile = normalisePersonalProfile(raw?.personalProfile);
  // Reuse explicitly saved profile fields from earlier Life-OS versions so onboarding
  // does not ask returning users to repeat details they have already entered.
  const legacyProfile = raw?.settings?.profile || {};
  const legacyFacts: Record<string, string> = {
    preferredName: typeof raw?.settings?.name === "string" ? raw.settings.name : "",
    goals: typeof legacyProfile.goals === "string" ? legacyProfile.goals : "",
    routine: typeof legacyProfile.routine === "string" ? legacyProfile.routine : "",
    interests: typeof legacyProfile.interests === "string" ? legacyProfile.interests : "",
    location: typeof raw?.settings?.manualWeatherCity === "string" ? raw.settings.manualWeatherCity : "",
  };
  const mergedFacts = { ...personalProfile.facts };
  for (const [field, value] of Object.entries(legacyFacts)) {
    if (!mergedFacts[field] && value.trim()) mergedFacts[field] = makeProfileFact(value, "user_text");
  }
  d.personalProfile = { ...personalProfile, facts: mergedFacts };
  d.onboarding = normaliseOnboardingState(raw?.onboarding);
  // Do not force returning users with existing records through first-run onboarding.
  // They can explicitly start the interview from Settings or the Home entry point.
  const hasLegacyUserContext = !!raw && !raw.onboarding && (
    !!raw.settings?.name || !!raw.settings?.profile?.about || !!raw.settings?.profile?.goals ||
    !!raw.settings?.profile?.routine || !!raw.settings?.profile?.instructions ||
    Object.entries(raw).some(([key, value]) => key !== "tasks" && Array.isArray(value) && value.length > 0) ||
    (Array.isArray(raw.tasks) && (raw.tasks.length > 2 || raw.tasks.some((task: any) => task && (!['1', '2'].includes(String(task.id)) || task.done === true || !["Review today's priorities", "Focused learning session"].includes(String(task.title))))))
  );
  if (hasLegacyUserContext) d.onboarding = { ...d.onboarding, status: "deferred" };
  d.settings.share = { ...initial.settings.share, ...old.share };
  d.settings.voiceAutoStart = old.voiceAutoStart === true;
  d.settings.voiceAutoWelcome = old.voiceAutoWelcome !== false;
  d.settings.manualWeatherCity = typeof old.manualWeatherCity === "string" ? old.manualWeatherCity.slice(0, 100) : "";
  d.settings.voiceGender = ["system", "male", "female"].includes(old.voiceGender) ? old.voiceGender : "system";
  d.settings.voiceInputLanguage = typeof old.voiceInputLanguage === "string" ? old.voiceInputLanguage : "auto";
  d.settings.voiceOutputLanguage = typeof old.voiceOutputLanguage === "string" ? old.voiceOutputLanguage : "en";
  d.settings.voicePitch = Number.isFinite(Number(old.voicePitch)) ? Math.min(2, Math.max(0, Number(old.voicePitch))) : 1;
  d.settings.voiceVolume = Number.isFinite(Number(old.voiceVolume)) ? Math.min(1, Math.max(0, Number(old.voiceVolume))) : 1;
  d.settings.voiceSilenceMs = Number.isFinite(Number(old.voiceSilenceMs)) ? Math.min(2200, Math.max(600, Math.round(Number(old.voiceSilenceMs)))) : 1050;
  d.settings.voiceContinueWhenBackground = old.voiceContinueWhenBackground === true;
  d.settings.saveVoiceTranscripts = old.saveVoiceTranscripts !== false;
  d.settings.voiceProfiles = old.voiceProfiles && typeof old.voiceProfiles === "object" ? old.voiceProfiles : {};
  d.settings.reduceMotion = old.reduceMotion === true;
  d.conversations = Array.isArray(d.conversations) ? d.conversations.filter((x: any) => x && typeof x.id === "string").map((item: any) => {
    const createdAt = typeof item.createdAt === "string" && !Number.isNaN(Date.parse(item.createdAt)) ? item.createdAt : new Date().toISOString();
    const updatedAt = typeof item.updatedAt === "string" && !Number.isNaN(Date.parse(item.updatedAt)) ? item.updatedAt : createdAt;
    return { id: item.id.slice(0, 120), title: String(item.title || "Saved conversation").trim().slice(0, 56) || "Saved conversation", createdAt, updatedAt };
  }) : [];
  d.savedOpportunityIds = Array.isArray(d.savedOpportunityIds) ? d.savedOpportunityIds.filter((x: any) => typeof x === "string").slice(0, 500) : [];
  const reminderRows = Array.isArray(d.opportunityReminders) ? d.opportunityReminders : [];
  const seenOpportunityReminders = new Set<string>();
  d.opportunityReminders = reminderRows.filter((item: any) => {
    if (!item || typeof item !== "object" || typeof item.opportunityId !== "string" || !item.opportunityId || seenOpportunityReminders.has(item.opportunityId)) return false;
    if (typeof item.reminderAt !== "string" || !Number.isFinite(Date.parse(item.reminderAt)) || !Number.isFinite(Number(item.notificationId))) return false;
    seenOpportunityReminders.add(item.opportunityId);
    return true;
  }).slice(0, 500).map((item: any) => ({
    id: String(item.id || `opportunity:${item.opportunityId}`).slice(0, 160),
    opportunityId: item.opportunityId.slice(0, 500),
    title: String(item.title || "Saved opportunity").slice(0, 220),
    deadline: String(item.deadline || "").slice(0, 40),
    reminderAt: item.reminderAt,
    notificationId: Math.max(1, Math.floor(Number(item.notificationId))),
  }));
  d.brainRuns = sanitiseBrainRunHistory(d.brainRuns, 100);
  // Migrate the existing single-thread chat history into one resumable session.
  const unassignedChats = (Array.isArray(d.chats) ? d.chats : []).filter((message: any) => !message.conversationId);
  if (unassignedChats.length) {
    const legacyId = "legacy-conversation";
    d.chats = d.chats.map((message: any) => message.conversationId ? message : { ...message, conversationId: legacyId });
    if (!d.conversations.some((conversation: any) => conversation.id === legacyId)) {
      const firstUser = unassignedChats.find((message: any) => message.role === "user");
      const title = String(firstUser?.content || "Previous conversation").trim().slice(0, 56) || "Previous conversation";
      const stamp = new Date().toISOString();
      d.conversations.unshift({ id: legacyId, title, createdAt: stamp, updatedAt: stamp });
    }
  }
  if (d.settings.activeConversationId && !d.conversations.some((conversation: any) => conversation.id === d.settings.activeConversationId)) {
    d.settings.activeConversationId = d.conversations[0]?.id;
  }
  // Rebuild missing session metadata for backups that already contain conversation IDs.
  const knownConversationIds = new Set(d.conversations.map((conversation: any) => conversation.id));
  const messageConversationIds = Array.from(new Set((d.chats || []).map((message: any) => message.conversationId).filter((id: any) => typeof id === "string")));
  for (const id of messageConversationIds) {
    if (knownConversationIds.has(id)) continue;
    const messages = d.chats.filter((message: any) => message.conversationId === id);
    const firstUser = messages.find((message: any) => message.role === "user");
    const createdAt = messages.find((message: any) => typeof message.createdAt === "string")?.createdAt || new Date().toISOString();
    const lastMessage = messages[messages.length - 1];
    d.conversations.push({ id, title: String(firstUser?.content || "Saved conversation").trim().slice(0, 56), createdAt, updatedAt: lastMessage?.createdAt || createdAt });
  }
  if (!d.settings.activeConversationId && d.conversations.length) d.settings.activeConversationId = d.conversations[0].id;
  if (old.shareSensitive && !old.share) d.settings.share = { ...d.settings.share, tasks: true, study: true, health: true, money: true };
  delete d.settings.shareSensitive;
  // Preserve the user's encrypted online-mode preference. App-level auth
  // validation gates every online request and turns this off on sign-out.
  d.settings.online = old.online === true;
  delete d.settings.googleConnected;
  for (const [k, v] of Object.entries(initial)) {
    if (Array.isArray(v)) d[k] = Array.isArray(d[k]) ? d[k].filter((x: any) => x && typeof x === "object") : [];
  }
  const pick = (value: any, options: string[], fallback: string) =>
    options.find(o => o.toLowerCase() === String(value || "").trim().toLowerCase()) || fallback;
  // Damaged or hand-edited values must not crash the screens that read them.
  for (const [k, v] of Object.entries(initial)) {
    if (!Array.isArray(v)) continue;
    d[k] = d[k].map((row: any) => {
      const r = { ...row };
      for (const f of ["date", "due", "target", "time", "createdAt"]) if (f in r && typeof r[f] !== "string") r[f] = "";
      for (const f of ["history", "takenLog", "review", "actions"]) if (f in r && !Array.isArray(r[f])) r[f] = [];
      return r;
    });
  }
  d.tasks = d.tasks.map((t: any) => ({
    ...t,
    title: String(t.title ?? "Untitled task"),
    area: String(t.area || "Personal"),
    due: /^\d{4}-\d{2}-\d{2}$/.test(t.due) ? t.due : today(),
    time: /^([01]\d|2[0-3]):[0-5]\d/.test(t.time) ? t.time : "09:00",
    repeat: pick(t.repeat, ["None", "Daily", "Weekly"], "None"),
    priority: pick(t.priority, ["urgent", "high", "normal", "low"], "normal"),
  }));
  return d as Data;
}

let cache: Data = initial;
let key: CryptoKey | null = null;
let salt = "";
let queue: Promise<void> = Promise.resolve();

// Small extra items (sign-in session, unfinished form), encrypted with the same key as the data.
const EXTRA = "life-os-extra:";
let extras: Promise<unknown> = Promise.resolve();
const inOrder = <T,>(job: () => Promise<T>): Promise<T> => {
  const next = extras.then(job);
  extras = next.catch(() => {});
  return next;
};
export const secureStore = {
  getItem: (name: string) => inOrder(async () => {
    const stored = localStorage.getItem(EXTRA + name);
    if (!stored || !key) return null;
    try { return await openBox(JSON.parse(stored) as Box, key); } catch { return null; }
  }),
  setItem: (name: string, value: string) => inOrder(async () => {
    const k = key;
    if (!k) return;
    const box = await seal(value, k, salt);
    if (key === k) localStorage.setItem(EXTRA + name, JSON.stringify(box));
  }),
  removeItem: (name: string) => inOrder(async () => localStorage.removeItem(EXTRA + name)),
};

// Call before opening a file picker or share sheet, so a slow choice does not lock the app.
let expectedAt = 0;
export const expectAway = () => { expectedAt = Date.now(); };
export const awayWasExpected = (hiddenAt: number) => hiddenAt - expectedAt < 5000;

export const hasVault = () => !!localStorage.getItem(VAULT);

// Opens the vault, or creates it and moves any old unencrypted data into it.
export async function unlock(pass: string) {
  const stored = localStorage.getItem(VAULT);
  if (stored) {
    const box = JSON.parse(stored) as Box;
    const k = await deriveKey(pass, box.salt);
    cache = normalize(JSON.parse(await openBox(box, k)));
    key = k; salt = box.salt;
  } else {
    const old = localStorage.getItem(KEY);
    const data = old ? normalize(JSON.parse(old)) : initial;
    const s = newSalt();
    const k = await deriveKey(pass, s);
    localStorage.setItem(VAULT, JSON.stringify(await seal(JSON.stringify(data), k, s)));
    cache = data; key = k; salt = s;
  }
  // The plain copies are removed only after the encrypted one is safely written or opened.
  localStorage.removeItem(KEY);
  localStorage.removeItem(KEY + "-unreadable");
  // Remove any legacy encrypted Google OAuth token from older builds.
  localStorage.removeItem(EXTRA + "google-oauth-token-v1");
}

export const load = () => cache;

export function save(d: Data) {
  cache = d;
  const k = key, s = salt;
  if (!k) return;
  // Recover the serial queue after any prior failure so one rejected write
  // cannot permanently prevent later saves.
  queue = queue.catch(() => {}).then(async () => {
    try {
      const box = await seal(JSON.stringify(d), k, s);
      if (key !== k) return;
      localStorage.setItem(VAULT, JSON.stringify(box));
      window.dispatchEvent(new CustomEvent("lifeos-save", { detail: true }));
    } catch (e) {
      console.error("LIFE OS local save failed", e);
      window.dispatchEvent(new CustomEvent("lifeos-save", { detail: false }));
    }
  });
}

export function clearData() {
  key = null;
  localStorage.clear();
  window.location.reload();
}

export async function backup(d: Data) {
  const name = `life-os-backup-${today()}.json`;
  if (!key) throw Error("Unlock the app first");
  // Wait for pending encrypted writes before producing the portable snapshot.
  await queue;
  const json = JSON.stringify(await seal(JSON.stringify(normalize(d)), key, salt));
  if (Capacitor.isNativePlatform()) {
    expectAway();
    // Android's WebView ignores download links, so write a file and open the share sheet.
    const { uri } = await Filesystem.writeFile({ path: name, data: json, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: name, files: [uri] });
    return;
  }
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function restore(f: File): Promise<Data> {
  let d: any;
  try { d = JSON.parse(await f.text()); } catch { throw Error("This file is not valid JSON."); }
  if (d?.v === 1 && d.data) {
    let k = d.salt === salt ? key : null;
    if (!k) {
      const pass = window.prompt("Passphrase used for this backup");
      if (pass === null || !pass) throw Error("Restore cancelled: backup passphrase was not provided.");
      k = await deriveKey(pass, d.salt);
    }
    d = JSON.parse(await openBox(d as Box, k));
  }
  if (!d || typeof d !== "object" || !Array.isArray(d.tasks)) throw Error("Invalid LIFE OS backup");
  const data = normalize(d);
  // A restored file never switches online AI on by itself.
  data.settings.online = false;
  return data;
}

/** Exports only the structured personal profile, encrypted with the unlocked local vault key. */
export async function exportPersonalProfile(profile: Data["personalProfile"]) {
  if (!key) throw Error("Unlock the local vault before exporting the personal profile.");
  const name = `life-os-personal-profile-${today()}.json`;
  const encrypted = JSON.stringify(await seal(JSON.stringify({ format: "life-os-personal-profile", version: 1, profile: normalisePersonalProfile(profile) }), key, salt));
  if (Capacitor.isNativePlatform()) {
    expectAway();
    const { uri } = await Filesystem.writeFile({ path: name, data: encrypted, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: name, files: [uri] });
    return;
  }
  const url = URL.createObjectURL(new Blob([encrypted], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Returns an AES-GCM encrypted snapshot for manual cloud backup. */
export async function exportEncryptedSnapshot(d: Data) {
  if (!key) throw Error("Unlock the local vault before creating a cloud backup.");
  const encryptionKey = key;
  const encryptionSalt = salt;
  await queue;
  return seal(JSON.stringify(normalize(d)), encryptionKey, encryptionSalt);
}

/** Opens an encrypted cloud snapshot without ever sending the local passphrase. */
export async function restoreEncryptedSnapshot(snapshot: unknown): Promise<Data> {
  let box: Box;
  try {
    box = (typeof snapshot === "string" ? JSON.parse(snapshot) : snapshot) as Box;
  } catch {
    throw Error("The cloud backup is not valid encrypted data.");
  }
  if (!box || box.v !== 1 || typeof box.salt !== "string" || typeof box.iv !== "string" || typeof box.data !== "string") {
    throw Error("The cloud backup format is not supported.");
  }
  let restoreKey = box.salt === salt ? key : null;
  if (!restoreKey) {
    const passphrase = window.prompt("Enter the local vault passphrase used when this cloud backup was created.");
    if (!passphrase) throw Error("Cloud restore cancelled because the passphrase was not provided.");
    restoreKey = await deriveKey(passphrase, box.salt);
  }
  let restored: any;
  try { restored = JSON.parse(await openBox(box, restoreKey)); }
  catch { throw Error("The passphrase is incorrect or the cloud backup is damaged."); }
  if (!restored || typeof restored !== "object" || !Array.isArray(restored.tasks)) throw Error("The decrypted cloud backup is not a valid LIFE OS dataset.");
  const data = normalize(restored);
  data.settings.online = false;
  return data;
}
