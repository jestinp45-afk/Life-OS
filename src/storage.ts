import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { initial } from "./data";
import { today } from "./dates";
import type { Data } from "./types";

const KEY = "life-os-data-v1";

// Fills in missing lists and tidies values saved by the earlier version.
export function normalize(raw: any): Data {
  const d: any = { ...initial, ...raw, settings: { ...initial.settings, ...(raw?.settings || {}) } };
  const old = raw?.settings || {};
  d.settings.profile = { ...initial.settings.profile, ...old.profile };
  d.settings.share = { ...initial.settings.share, ...old.share };
  if (old.shareSensitive && !old.share) d.settings.share = { ...d.settings.share, tasks: true, study: true, health: true, money: true };
  delete d.settings.shareSensitive;
  for (const [k, v] of Object.entries(initial)) {
    if (Array.isArray(v)) d[k] = Array.isArray(d[k]) ? d[k].filter((x: any) => x && typeof x === "object") : [];
  }
  const pick = (value: any, options: string[], fallback: string) =>
    options.find(o => o.toLowerCase() === String(value || "").trim().toLowerCase()) || fallback;
  d.tasks = d.tasks.map((t: any) => ({
    ...t,
    repeat: pick(t.repeat, ["None", "Daily", "Weekly"], "None"),
    priority: pick(t.priority, ["urgent", "high", "normal", "low"], "normal"),
  }));
  return d as Data;
}

export function load(): Data {
  const text = localStorage.getItem(KEY);
  if (!text) return initial;
  try {
    return normalize(JSON.parse(text));
  } catch {
    // Keep the unreadable copy instead of silently overwriting it.
    localStorage.setItem(KEY + "-unreadable", text);
    return initial;
  }
}

export function save(d: Data) {
  try { localStorage.setItem(KEY, JSON.stringify(d)); }
  catch (e) { console.error("LIFE OS local save failed", e); }
}

export const clearData = () => localStorage.removeItem(KEY);

export async function backup(d: Data) {
  const name = `life-os-backup-${today()}.json`;
  const json = JSON.stringify(d, null, 2);
  if (Capacitor.isNativePlatform()) {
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
  const d = JSON.parse(await f.text());
  if (!d || typeof d !== "object" || !Array.isArray(d.tasks)) throw Error("Invalid LIFE OS backup");
  return normalize(d);
}
