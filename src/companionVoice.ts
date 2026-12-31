import { TextToSpeech } from "@capacitor-community/text-to-speech";
import type { Data } from "./types";

export type CompanionVoice = {
  id: string;
  index: number;
  name: string;
  lang: string;
  localService?: boolean;
  isDefault?: boolean;
};

export type CompanionVoiceCatalog = {
  voices: CompanionVoice[];
  languages: string[];
};

type NativeVoice = {
  voiceURI?: string;
  name?: string;
  lang?: string;
  localService?: boolean;
  default?: boolean;
};

const clean = (value: unknown): string => typeof value === "string" ? value.trim() : "";

/** Fetches the real voices exposed by the installed system TTS engine. No synthetic gender labels are added. */
export async function discoverCompanionVoices(): Promise<CompanionVoiceCatalog> {
  const [voiceResult, languageResult] = await Promise.all([
    TextToSpeech.getSupportedVoices(),
    TextToSpeech.getSupportedLanguages().catch(() => ({ languages: [] as string[] })),
  ]);
  const raw = (voiceResult.voices || []) as unknown as NativeVoice[];
  const baseVoices = raw.map((voice, index) => {
    const name = clean(voice.name) || `Installed voice ${index + 1}`;
    const lang = clean(voice.lang) || "und";
    // voiceURI is preferred; name + locale remains stable when an engine omits it.
    const stableKey = clean(voice.voiceURI) || `${lang}|${name}`;
    return { stableKey, index, name, lang, localService: voice.localService, isDefault: voice.default };
  });
  const keyCounts = new Map<string, number>();
  const voices = baseVoices.map(voice => {
    const duplicateIndex = keyCounts.get(voice.stableKey) || 0;
    keyCounts.set(voice.stableKey, duplicateIndex + 1);
    return { ...voice, id: duplicateIndex ? `${voice.stableKey}|duplicate-${duplicateIndex}` : voice.stableKey };
  }).map(({ stableKey: _stableKey, ...voice }) => voice);
  const reportedLanguages = (languageResult.languages || []).map(clean).filter(Boolean);
  const languages = Array.from(new Set([...reportedLanguages, ...voices.map(voice => voice.lang)])).sort();
  return { voices, languages };
}

export function languageBase(language: string): string {
  return language.toLowerCase().split(/[-_]/)[0] || "";
}

export function voicesForLanguage(voices: CompanionVoice[], language: string): CompanionVoice[] {
  const base = languageBase(language);
  return voices.filter(voice => languageBase(voice.lang) === base);
}

export function voiceProfileKey(language: string): string {
  return language.trim() || "en-IN";
}

export function selectedVoiceId(settings: Data["settings"], language: string, gender = settings.voiceGender || "system"): string | undefined {
  if (gender === "system") return undefined;
  const profiles = settings.voiceProfiles || {};
  return profiles[voiceProfileKey(language)]?.[gender as "male" | "female"];
}

/** Resolve the currently assigned gender voice to the current engine ordering. */
export function selectedVoiceIndex(voices: CompanionVoice[], settings: Data["settings"], language: string): number | undefined {
  const gender = settings.voiceGender || "system";
  const profileId = selectedVoiceId(settings, language, gender);
  if (profileId) {
    const voice = voices.find(item => item.id === profileId);
    if (voice && languageBase(voice.lang) === languageBase(language)) return voice.index;
  }
  // Backward compatibility with the 1.7 voice-index preference when no new profile is configured.
  if (gender === "system" && typeof settings.voiceIndex === "number" && settings.voiceIndex >= 0 && voices[settings.voiceIndex]) {
    const legacy = voices[settings.voiceIndex];
    if (!language || languageBase(legacy.lang) === languageBase(language)) return settings.voiceIndex;
  }
  return undefined;
}

export function resolveOutputLanguage(voices: CompanionVoice[], requested: string, fallback: string): string {
  const target = requested && requested !== "system" ? requested : fallback;
  const exact = voices.find(voice => voice.lang.toLowerCase() === target.toLowerCase());
  if (exact) return exact.lang;
  const sameLanguage = voices.find(voice => languageBase(voice.lang) === languageBase(target));
  return sameLanguage?.lang || target || "en-IN";
}

export function voiceDisplayName(voice: CompanionVoice): string {
  const language = voice.lang.toUpperCase();
  const origin = voice.localService === true ? " · on-device" : voice.localService === false ? " · network" : "";
  // Android often returns a locale as `name` and stores the differentiating
  // engine voice identifier in `voiceURI` (for example, a voice variant).
  // Showing that identifier makes otherwise identical installed variants selectable.
  const variant = voice.id && voice.id !== voice.name
    ? voice.id.replace(/^[^:]+:/, "").replace(/[-_#]+/g, " ").replace(/\s+/g, " ").trim()
    : "";
  return `${voice.name}${variant ? ` · ${variant}` : ""} (${language}${origin})`;
}

export function setVoiceProfile(
  current: Data["settings"]["voiceProfiles"],
  language: string,
  gender: "male" | "female",
  voiceId: string,
): NonNullable<Data["settings"]["voiceProfiles"]> {
  const profiles = { ...(current || {}) };
  const key = voiceProfileKey(language);
  const existing = { ...(profiles[key] || {}) };
  if (voiceId) existing[gender] = voiceId;
  else delete existing[gender];
  profiles[key] = existing;
  return profiles;
}
