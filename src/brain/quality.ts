import type { EvidenceQuality } from "./types";

type EvidenceInput = { sources?: Array<{ id?: string; title?: string; url?: string; publisher?: string; retrievedAt?: string; publishedAt?: string; updatedAt?: string; excerpt?: string; directEvidence?: boolean }>; managerVerification?: { status?: string }; centralVerification?: { status?: string } };

/** A quality indicator only. This never upgrades the manager or Central Brain verification state. */
export function assessEvidenceQuality(result: EvidenceInput | null | undefined, now = new Date()): EvidenceQuality {
  const sources = Array.isArray(result?.sources) ? result!.sources!.slice(0, 12) : [];
  if (!sources.length) return { status: "unverified", score: 0, sourceCount: 0, directEvidenceCount: 0, staleSourceCount: 0, duplicateSourceCount: 0, warnings: ["No source evidence was returned."] };
  const warnings: string[] = [];
  const urls = new Set<string>();
  let duplicateSourceCount = 0;
  let staleSourceCount = 0;
  let directEvidenceCount = 0;
  let complete = 0;
  for (const source of sources) {
    let validUrl = false;
    let key = "";
    try { const url = new URL(String(source.url || "")); validUrl = url.protocol === "https:" && !url.username && !url.password; url.hash = ""; key = url.toString().replace(/\/$/, "").toLowerCase(); } catch { validUrl = false; }
    if (validUrl && key) { if (urls.has(key)) duplicateSourceCount += 1; else urls.add(key); }
    else warnings.push(`Source ${source.id || "unknown"} has an invalid or non-HTTPS URL.`);
    if (source.title?.trim() && source.publisher?.trim() && source.retrievedAt && source.excerpt?.trim() && validUrl) complete += 1;
    if (source.directEvidence === true) directEvidenceCount += 1;
    const dateValue = source.updatedAt || source.publishedAt || source.retrievedAt;
    const stamp = dateValue ? Date.parse(dateValue) : NaN;
    if (!Number.isFinite(stamp)) warnings.push(`Source ${source.id || "unknown"} has no usable publication, update or retrieval date.`);
    else if (now.getTime() - stamp > 365 * 86400000) staleSourceCount += 1;
    else if (stamp > now.getTime() + 86400000) warnings.push(`Source ${source.id || "unknown"} contains a future date.`);
  }
  if (duplicateSourceCount) warnings.push("Duplicate source URLs were returned; multiple copies do not count as independent corroboration.");
  if (staleSourceCount) warnings.push(`${staleSourceCount} source(s) are older than one year and may be outdated.`);
  if (directEvidenceCount < sources.length) warnings.push("Some results are metadata or landing pages, not direct evidence for the complete claim.");
  const score = Math.max(0, Math.min(1, (complete / sources.length) * 0.45 + (directEvidenceCount / sources.length) * 0.3 + ((sources.length - duplicateSourceCount) / sources.length) * 0.15 + ((sources.length - staleSourceCount) / sources.length) * 0.1));
  const central = result?.centralVerification?.status;
  const manager = result?.managerVerification?.status;
  let status: EvidenceQuality["status"] = "unverified";
  if (central === "conflicting" || manager === "conflicting" || duplicateSourceCount === sources.length) status = "conflicting";
  else if (central === "verified" && manager === "verified" && complete === sources.length && directEvidenceCount === sources.length && staleSourceCount === 0 && duplicateSourceCount === 0) status = "verified";
  else if (complete > 0) status = "partially-verified";
  return { status, score: Number(score.toFixed(2)), sourceCount: sources.length, directEvidenceCount, staleSourceCount, duplicateSourceCount, warnings };
}
