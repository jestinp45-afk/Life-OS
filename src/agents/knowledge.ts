import type { AgentId } from "../types";

export type EvidenceSource = {
  id: string;
  title: string;
  url: string;
  publisher: string;
  retrievedAt: string;
  excerpt: string;
  publishedAt?: string;
  updatedAt?: string;
  directEvidence?: boolean;
  evidenceType?: string;
  providerId?: string;
  agentId?: AgentId;
};
export type KnowledgeResult = { agent: AgentId; query: string; sources: EvidenceSource[]; notice?: string; providerStatus?: Record<string, string | number>; managerVerification?: EvidenceReview; centralVerification?: CentralEvidenceReview };
export type EvidenceReview = { status: "verified" | "partially-verified" | "conflicting" | "unverified"; checkedAt: string; reasons: string[] };
export type CentralEvidenceItem = { url: string; accessible: boolean; finalUrl?: string; httpStatus?: number; titleFound: boolean; excerptMatch: number; publishedAt?: string; updatedAt?: string; lastModified?: string; recheckedAt: string; note: string };
export type CentralEvidenceReview = EvidenceReview & { items: CentralEvidenceItem[] };

/** Requests evidence from the authenticated Life-OS gateway. The gateway owns the source allowlist. */
export async function retrieveAgentKnowledge(baseUrl: string, token: string, agent: AgentId, query: string): Promise<KnowledgeResult> {
  const base = baseUrl.replace(/\/+$/, "");
  const response = await fetch(`${base}/api/knowledge/search`, {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(25000), body: JSON.stringify({ agent, query: query.slice(0, 1200) }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Knowledge service error (${response.status})`);
  return data as KnowledgeResult;
}

/** Manager-level metadata and provenance review. It never upgrades absent evidence to verified. */
export function reviewEvidenceAtManager(result: KnowledgeResult, now = new Date()): EvidenceReview {
  const reasons: string[] = [];
  if (!result.sources.length) return { status: "unverified", checkedAt: now.toISOString(), reasons: [result.notice || "No source evidence was returned by the research connector."] };
  for (const source of result.sources) {
    let valid = false;
    try { const url = new URL(source.url); valid = url.protocol === "https:" && !!url.hostname; } catch { /* invalid source URL */ }
    if (!valid || !source.title?.trim() || !source.publisher?.trim() || !source.retrievedAt || !source.excerpt?.trim()) reasons.push(`Source ${source.id || source.title || "unknown"} has incomplete provenance or supporting content.`);
    const dates = [source.publishedAt, source.updatedAt, source.retrievedAt].filter(Boolean) as string[];
    if (dates.some(value => Number.isNaN(Date.parse(value)) || Date.parse(value) > now.getTime() + 24 * 60 * 60 * 1000)) reasons.push(`Source ${source.id} contains an invalid or future date.`);
    if (result.agent !== "spiritual" && !source.publishedAt && !source.updatedAt) reasons.push(`Source ${source.id} does not provide a publication or update date yet.`);
  }
  if (result.sources.some(source => source.directEvidence !== true)) reasons.push("At least one result is a metadata record or source landing page rather than direct evidence for the full claim.");
  return { status: reasons.length ? "partially-verified" : "verified", checkedAt: now.toISOString(), reasons };
}

/** Central Brain's separate server-side source fetch; failures remain partially verified/unverified. */
export async function reviewEvidenceAtCentral(baseUrl: string, token: string, result: KnowledgeResult): Promise<CentralEvidenceReview> {
  const now = new Date().toISOString();
  if (!result.sources.length) return { status: "unverified", checkedAt: now, reasons: ["The Central Brain received no original source URLs to recheck."], items: [] };
  const base = baseUrl.replace(/\/+$/, "");
  try {
    const response = await fetch(`${base}/api/knowledge/verify`, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(30000), body: JSON.stringify({ sources: result.sources.slice(0, 8).map(source => ({ id: source.id, title: source.title, url: source.url, excerpt: source.excerpt, publishedAt: source.publishedAt, updatedAt: source.updatedAt, directEvidence: source.directEvidence === true })) }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || !Array.isArray(body.items)) throw new Error(body.error || `Central source recheck failed (${response.status}).`);
    const items = body.items as CentralEvidenceItem[];
    const dateChecked = items.map((item, index) => {
      if (result.agent === "spiritual") return true;
      const source = result.sources[index];
      const independentlyPublished = item.publishedAt ? Date.parse(item.publishedAt) : NaN;
      const independentlyUpdated = item.updatedAt || item.lastModified ? Date.parse(item.updatedAt || item.lastModified || "") : NaN;
      const validPublished = Number.isFinite(independentlyPublished) && independentlyPublished <= Date.now() + 24 * 60 * 60 * 1000;
      const validUpdated = Number.isFinite(independentlyUpdated) && independentlyUpdated <= Date.now() + 24 * 60 * 60 * 1000;
      const sourcePublished = source?.publishedAt ? Date.parse(source.publishedAt) : NaN;
      const sourceUpdated = source?.updatedAt ? Date.parse(source.updatedAt) : NaN;
      const publishedConsistent = !Number.isFinite(sourcePublished) || (validPublished && Math.abs(independentlyPublished - sourcePublished) <= 48 * 60 * 60 * 1000);
      const updatedConsistent = !Number.isFinite(sourceUpdated) || (validUpdated && Math.abs(independentlyUpdated - sourceUpdated) <= 48 * 60 * 60 * 1000);
      // Do not accept a manager-supplied date on its own: the second pass must find a date on the original page.
      return (validPublished || validUpdated) && publishedConsistent && updatedConsistent;
    });
    const good = items.filter((item, index) => item.accessible && item.titleFound && item.excerptMatch >= 0.35 && dateChecked[index]);
    const reasons = items.map((item, index) => ({ item, index })).filter(({ item, index }) => !item.accessible || !item.titleFound || item.excerptMatch < 0.35 || !dateChecked[index]).map(({ item, index }) => `${item.url}: ${!dateChecked[index] ? "No publication/update date could be independently extracted from the original page, or its date conflicts with the submitted metadata." : item.note}`);
    if (items.length !== result.sources.length) reasons.push("The number of source rechecks did not match the submitted source records.");
    const metadataOnly = result.sources.some(source => source.directEvidence !== true);
    if (metadataOnly) reasons.push("Some source records are explicitly metadata-only; source accessibility does not prove the complete claim.");
    let status: CentralEvidenceReview["status"] = "unverified";
    if (good.length === items.length && items.length === result.sources.length && !metadataOnly) status = "verified";
    else if (good.length > 0) status = "partially-verified";
    return { status, checkedAt: new Date().toISOString(), reasons, items };
  } catch (error) {
    return { status: "partially-verified", checkedAt: new Date().toISOString(), reasons: [error instanceof Error ? error.message : "The Central Brain could not independently retrieve the original sources."], items: [] };
  }
}
