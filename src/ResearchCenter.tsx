import { useCallback, useEffect, useState } from "react";
import { Activity, Clock3, Plus, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import { Setting } from "./parts";
import type { AgentId } from "./types";
import { loadResearchStatus, removeResearchSubscription, runResearchNow, saveResearchSubscription, syncContinuousResearch, type ResearchStatus } from "./continuousResearch";

type Props = {
  token: string;
  enabled: boolean;
  workerUrl: string;
  onEnabledChange: (enabled: boolean) => void;
  notify: (message: string) => void;
};
const agentNames: Record<AgentId, string> = {
  routine: "Routine & Planner", study: "Study & Assignments", career: "Career & Skills", health: "Health & Fitness",
  medication: "Medication Reminder", diet: "Diet & Nutrition", sleep: "Sleep Intelligence", wellness: "Mental Wellness",
  skincare: "Skin Care", activity: "Daily Activities Coach", finance: "Finance & Budget", relationships: "Relationships",
  spiritual: "Spiritual Growth", digital: "Digital Wellbeing", market: "Market Research", documents: "Document Intelligence", privacy: "Privacy & Security",
};
const timeLabel = (value?: string | null) => value ? new Date(value).toLocaleString() : "Not yet scanned";

export default function ResearchCenter({ token, enabled, workerUrl, onEnabledChange, notify }: Props) {
  const [status, setStatus] = useState<ResearchStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [savingTopic, setSavingTopic] = useState(false);
  const [topicAgent, setTopicAgent] = useState<AgentId>("health");
  const [topic, setTopic] = useState("");
  const [intervalMinutes, setIntervalMinutes] = useState(720);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!token || !workerUrl) { setStatus(null); return; }
    setLoading(true); setError("");
    try { setStatus(await loadResearchStatus(workerUrl, token)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load research status."); }
    finally { setLoading(false); }
  }, [token, workerUrl]);

  useEffect(() => {
    let active = true;
    if (!token || !workerUrl) { setStatus(null); return; }
    void (async () => {
      try {
        await syncContinuousResearch(workerUrl, token, enabled);
        const result = await loadResearchStatus(workerUrl, token);
        if (active) { setStatus(result); setError(""); }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Research setup is unavailable.");
      }
    })();
    return () => { active = false; };
  }, [token, workerUrl, enabled]);

  const toggle = async (next: boolean) => {
    if (!token) { notify("Sign in to manage continuous research."); return; }
    try {
      await syncContinuousResearch(workerUrl, token, next, true);
      onEnabledChange(next);
      notify(next ? "Continuous research subscriptions enabled." : "Continuous research paused. On-demand research remains available.");
      await refresh();
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : "Could not update research subscriptions.");
    }
  };

  const runNow = async () => {
    if (!token) { notify("Sign in to run research."); return; }
    setRunning(true);
    try {
      const result = await runResearchNow(workerUrl, token);
      notify(result.message);
      await refresh();
    } catch (cause) { notify(cause instanceof Error ? cause.message : "Research scan failed."); }
    finally { setRunning(false); }
  };

  const addTopic = async () => {
    const cleanTopic = topic.trim();
    if (cleanTopic.length < 5) { notify("Enter a research topic with at least five characters."); return; }
    setSavingTopic(true);
    try {
      await saveResearchSubscription(workerUrl, token, topicAgent, cleanTopic, intervalMinutes);
      setTopic("");
      notify("Research topic added to the continuous monitoring queue.");
      await refresh();
    } catch (cause) { notify(cause instanceof Error ? cause.message : "Could not add research topic."); }
    finally { setSavingTopic(false); }
  };

  const removeTopic = async (id: string) => {
    try {
      await removeResearchSubscription(workerUrl, token, id);
      notify("Research topic removed.");
      await refresh();
    } catch (cause) { notify(cause instanceof Error ? cause.message : "Could not remove research topic."); }
  };

  const subscriptions = status?.subscriptions || [];
  const activeCount = subscriptions.filter(row => row.enabled === 1).length;
  const respondingProviders = new Set((status?.providerHealth || []).filter(provider => provider.status === "responded").map(provider => provider.provider_id)).size;
  const lastRun = status?.recentRuns?.[0];
  return <section className="card settings research-center">
    <Setting title="Continuous external research" detail="All 17 agents monitor their approved research topics and publish eligible public-source findings to your account's shared knowledge workspace." value={enabled} change={value => void toggle(value)} />
    <div className="actions">
      <button className="secondary" onClick={() => void refresh()} disabled={loading || !token}><RefreshCw size={14}/> Refresh status</button>
      <button className="primary" onClick={() => void runNow()} disabled={running || !token || !enabled}><Activity size={14}/> {running ? "Researching…" : "Run research now"}</button>
    </div>
    {!token && <p className="muted">Sign in and configure the AI Worker URL to activate cloud research.</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {status && <>
      <div className="research-metrics">
        <div><b>{activeCount}/17</b><small>Active agent topics</small></div>
        <div><b>{status.recentRuns?.length || 0}</b><small>Recent scans</small></div>
        <div><b>{respondingProviders}</b><small>Responding providers</small></div>
      </div>
      <div className="list-row"><span className="grow"><b>Last completed scan</b><small>{timeLabel(lastRun?.completed_at || status.scheduler?.lastScanAt)}</small></span><span className={`state-pill ${lastRun?.status === "completed" ? "good" : ""}`}>{lastRun?.status || (enabled ? "waiting for scheduler" : "paused")}</span></div>
      <div className="research-topic-editor">
        <b>Monitor a custom topic</b>
        <div className="research-topic-fields">
          <label>Specialist agent
            <select value={topicAgent} onChange={event => setTopicAgent(event.target.value as AgentId)} disabled={!enabled || savingTopic}>
              {Object.entries(agentNames).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          <label>Research interval
            <select value={intervalMinutes} onChange={event => setIntervalMinutes(Number(event.target.value))} disabled={!enabled || savingTopic}>
              <option value={360}>Every 6 hours</option>
              <option value={720}>Every 12 hours</option>
              <option value={1440}>Every 24 hours</option>
              <option value={10080}>Every 7 days</option>
            </select>
          </label>
        </div>
        <label>Research topic
          <input value={topic} onChange={event => setTopic(event.target.value)} placeholder="e.g. evidence-based nursing career fellowships" maxLength={200} disabled={!enabled || savingTopic} />
        </label>
        <button className="secondary" onClick={() => void addTopic()} disabled={!enabled || savingTopic || !token || topic.trim().length < 5}><Plus size={14}/>{savingTopic ? "Adding…" : "Add monitored topic"}</button>
        {!enabled && <small className="muted">Enable continuous research to add scheduled topics. On-demand research remains available while monitoring is paused.</small>}
      </div>
      <div className="research-agent-list">
        {subscriptions.map(row => <div className="list-row" key={row.id}>
          <span className="grow"><b>{agentNames[row.agent_id] || row.agent_id}</b><small>{row.topic}</small><small><Clock3 size={11}/> Every {Math.round(row.interval_minutes / 60)} hours · Last scan: {timeLabel(row.last_scan_at)}</small></span>
          <span className={`state-pill ${row.enabled === 1 ? "good" : ""}`}>{row.enabled === 1 ? "Active" : "Paused"}</span>
          <button className="icon-button" aria-label={`Remove ${row.topic}`} title="Remove research topic" onClick={() => void removeTopic(row.id)} disabled={!token}><Trash2 size={14}/></button>
        </div>)}
        {!subscriptions.length && !loading && <p className="muted">No subscriptions found. Enable continuous research to create the 17 default specialist research topics.</p>}
      </div>
      <p className="muted"><ShieldCheck size={13}/> Shared research contains approved public-source findings only. Private personal records and journals are excluded. Provider health and scan completion are reported separately.</p>
    </>}
  </section>;
}
