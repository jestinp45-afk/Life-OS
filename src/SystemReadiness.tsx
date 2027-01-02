import { useCallback, useEffect, useState } from "react";
type Props = { token: string };
type ServiceState = { ready?: boolean; configured?: boolean; missingTables?: string[]; missingColumns?: string[]; status?: string; note?: string };
type Readiness = { generatedAt?: string; knowledgeDb?: ServiceState; knowledgeBaseSchema?: ServiceState; knowledgePhase2Schema?: ServiceState; autonomyDb?: ServiceState; socialDb?: ServiceState; calendar?: ServiceState; continuousResearch?: ServiceState; security?: ServiceState };
const BASE = (import.meta.env.VITE_AI_WORKER_URL as string | undefined)?.replace(/\/+$/, "") || "";
async function request(token: string): Promise<Readiness> {
  if (!BASE) throw new Error("VITE_AI_WORKER_URL is not configured in this build.");
  if (!token) throw new Error("Sign in to check server integrations.");
  const response = await fetch(`${BASE}/api/system/readiness`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15000) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || `Readiness check returned ${response.status}.`);
  return result;
}
function label(value?: ServiceState) { return value?.ready ? "Ready" : value?.configured ? "Partially configured" : "Not configured"; }
export default function SystemReadiness({ token }: Props) {
  const [data, setData] = useState<Readiness | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => {
    if (!token) { setData(null); setError("Sign in to inspect server-side integration readiness."); return; }
    setBusy(true); setError("");
    try { setData(await request(token)); } catch (issue) { setError(issue instanceof Error ? issue.message : "Readiness could not be checked."); }
    finally { setBusy(false); }
  }, [token]);
  useEffect(() => { void refresh(); }, [refresh]);
  const rows: Array<[string, ServiceState | undefined]> = [
    ["KNOWLEDGE_DB binding and base schema", data?.knowledgeBaseSchema || data?.knowledgeDb],
    ["Phase 2 research schema migration", data?.knowledgePhase2Schema || data?.knowledgeDb],
    ["Continuous research prerequisites", data?.continuousResearch],
    ["Autonomy database", data?.autonomyDb],
    ["Social / Calendar database", data?.socialDb],
    ["Google Calendar OAuth", data?.calendar],
    ["Token encryption and API rate limiting", data?.security],
  ];
  return <section className="card settings system-readiness" aria-label="Server readiness">
    <div className="between"><div><b>Server & integration readiness</b><small className="muted">Checks actual Worker bindings and D1 tables; configuration alone is not treated as a live provider test.</small></div><button className="secondary" disabled={busy || !token} onClick={() => void refresh()}>{busy ? "Checking…" : "Check status"}</button></div>
    {!token && <p className="muted">{error}</p>}
    {error && token && <p className="form-error" role="alert">{error}</p>}
    {data && <>
      {rows.map(([name, state]) => <div className="row" key={name}><span className="grow">{name}{state?.missingTables?.length ? <small>Missing tables: {state.missingTables.join(", ")}</small> : null}{state?.missingColumns?.length ? <small>Incomplete table columns: {state.missingColumns.join("; ")}</small> : null}{state?.note ? <small>{state.note}</small> : null}</span><span className={state?.ready ? "state-pill good" : "state-pill"}>{label(state)}</span></div>)}
      <small className="muted">Checked {data.generatedAt ? new Date(data.generatedAt).toLocaleString() : "just now"}. Scheduled trigger execution and external provider uptime still require deployment/runtime monitoring.</small>
    </>}
  </section>;
}
