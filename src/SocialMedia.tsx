import { useCallback, useEffect, useRef, useState } from "react";
import type { Data } from "./types";

type Provider = "meta" | "youtube";
type Connection = { provider: string; connected: boolean; displayName?: string; accountId?: string; connectedAt?: string };
type Props = { d: Data; setData: (next: Data | ((old: Data) => Data)) => void; token: string; notify: (message: string) => void };
const BASE = (import.meta.env.VITE_AI_WORKER_URL as string | undefined)?.replace(/\/+$/, "") || "";
const providers = [
  { id: "meta", title: "Facebook & Instagram", detail: "Connect a Meta account and select a Facebook Page or linked Instagram professional account when publishing.", scope: "Pages and Instagram publishing permissions" },
  { id: "youtube", title: "YouTube", detail: "Connect a Google account to identify your channel and prepare a publishing workflow.", scope: "YouTube channel access" },
  { id: "whatsapp", title: "WhatsApp Business", detail: "Available through the Meta Business Platform after business setup and phone-number verification.", scope: "Business messaging permissions" },
];

async function api(token: string, path: string, body?: unknown) {
  if (!BASE) throw new Error("Configure VITE_AI_WORKER_URL in the app build environment first.");
  if (!token) throw new Error("Sign in to Life-OS first.");
  const response = await fetch(`${BASE}${path}`, { method: body === undefined ? "GET" : "POST", headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { "Content-Type": "application/json" }) }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(30000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Social service returned ${response.status}.`);
  return data;
}

export default function SocialMedia({ d, setData, token, notify }: Props) {
  const [connections, setConnections] = useState<Connection[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [oauthUrl, setOauthUrl] = useState("");
  const [platform, setPlatform] = useState("facebook");
  const [message, setMessage] = useState("");
  const [pageId, setPageId] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [phoneId, setPhoneId] = useState("");
  const [recipient, setRecipient] = useState("");
  const [draftTitle, setDraftTitle] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [analytics, setAnalytics] = useState<any>(null);
  const [analyticsBusy, setAnalyticsBusy] = useState(false);
  const [analyticsTarget, setAnalyticsTarget] = useState("facebook");
  const publishKeyRef = useRef<string | null>(null);
  const drafts = Array.isArray((d as any).socialDrafts) ? (d as any).socialDrafts : [];
  const activity = Array.isArray((d as any).socialActivity) ? (d as any).socialActivity : [];

  const refresh = useCallback(async () => {
    if (!token || !BASE) return;
    try { const result = await api(token, "/api/social/connections"); setConnections(result.connections || []); }
    catch (error) { setStatus(error instanceof Error ? error.message : "Unable to load social connections."); }
  }, [token]);
  useEffect(() => { refresh(); }, [refresh]);

  const connect = async (provider: Provider) => {
    setBusy(true); setStatus("");
    try {
      const result = await api(token, "/api/social/oauth/start", { provider });
      setOauthUrl(result.url);
      const popup = window.open(result.url, "lifeos-social-connect", "popup,width=620,height=760");
      if (!popup) { setStatus("Open the secure authorisation link below, complete provider sign-in, then return here and refresh connections."); setBusy(false); return; }
      setStatus("Complete authorisation in the opened window. Life-OS will refresh the connection list shortly.");
      let checks = 0;
      const timer = window.setInterval(async () => {
        checks += 1;
        if (popup.closed || checks >= 30) { window.clearInterval(timer); await refresh(); setBusy(false); }
      }, 2000);
    } catch (error) { setStatus(error instanceof Error ? error.message : "Connection could not start."); setBusy(false); }
  };

  const disconnect = async (provider: string) => {
    if (!confirm(`Disconnect ${provider}? Life-OS will remove its stored authorisation token.`)) return;
    setBusy(true);
    try { await api(token, "/api/social/disconnect", { provider }); await refresh(); setStatus(`${provider} disconnected.`); }
    catch (error) { setStatus(error instanceof Error ? error.message : "Disconnect failed."); }
    finally { setBusy(false); }
  };

  const saveDraft = () => {
    if (!message.trim()) { notify("Write the content before saving a draft."); return; }
    const row = { id: `${Date.now()}`, title: draftTitle.trim() || `${platform} draft`, platform, message: message.trim(), imageUrl: imageUrl.trim(), pageId: pageId.trim(), phoneId: phoneId.trim(), recipient: recipient.trim(), createdAt: new Date().toISOString(), scheduledAt: scheduledAt || "", status: scheduledAt ? "planned" : "draft" };
    setData(old => ({ ...old, socialDrafts: [...((old as any).socialDrafts || []), row] } as Data));
    notify("Draft saved locally in your encrypted Life-OS vault.");
  };

  const publish = async () => {
    if (!message.trim()) { notify("Add the content first."); return; }
    const description = platform === "facebook" ? "Publish this text to the Facebook Page selected by its Page ID?" : platform === "instagram" ? "Create and publish this Instagram photo post using the public image URL and caption?" : "Send this WhatsApp Business message to the entered recipient?";
    if (!confirm(`${description}\n\nThis action will contact the external platform. Continue?`)) return;
    setBusy(true); setStatus("Approval received. Sending the request to the official platform API…");
    try {
      const actionKey = publishKeyRef.current || (publishKeyRef.current = crypto.randomUUID());
      const payload: any = { platform, message: message.trim(), idempotencyKey: actionKey };
      if (platform === "facebook") payload.pageId = pageId.trim();
      if (platform === "instagram") { payload.imageUrl = imageUrl.trim(); payload.pageId = pageId.trim(); }
      if (platform === "whatsapp") { payload.phoneNumberId = phoneId.trim(); payload.recipient = recipient.trim(); }
      const result = await api(token, "/api/social/publish", payload);
      setStatus(result.message || "The platform accepted the request.");
      setData(old => ({ ...old, socialActivity: [...((old as any).socialActivity || []), { id: `${Date.now()}`, platform, message: message.trim().slice(0, 180), externalId: result.id || "", createdAt: new Date().toISOString(), status: "accepted" }] } as Data));
      setMessage("");
      publishKeyRef.current = null;
      notify("External platform accepted the action.");
    } catch (error) {
      const key = publishKeyRef.current;
      const receipt = key ? await api(token, `/api/actions/status?key=${encodeURIComponent(key)}`).catch(() => null) : null;
      if (receipt?.status === "succeeded") {
        setStatus("The action ledger confirms the provider accepted this action. Check the destination post/message before composing another.");
        publishKeyRef.current = null;
      } else if (receipt?.status === "pending" || receipt?.status === "outcome-unknown") {
        setStatus("The provider result is not conclusive. Check the destination account before trying again; Life-OS will not repeat this action automatically.");
      } else if (receipt?.status === "failed") {
        setStatus("The provider explicitly rejected this action. You can review the details and approve a new attempt.");
        publishKeyRef.current = null;
      } else setStatus(error instanceof Error ? error.message : "The platform action did not return a conclusive result. Check the destination account before approving another attempt.");
    }
    finally { setBusy(false); }
  };


  const loadAnalytics = async () => {
    setAnalyticsBusy(true); setAnalytics(null);
    try { const result = await api(token, "/api/social/analytics", { platform: analyticsTarget, pageId: pageId.trim() }); setAnalytics(result); }
    catch (error) { setStatus(error instanceof Error ? error.message : "Analytics could not be loaded."); }
    finally { setAnalyticsBusy(false); }
  };

  const removeDraft = (id: string) => setData(old => ({ ...old, socialDrafts: ((old as any).socialDrafts || []).filter((x: any) => x.id !== id) } as Data));

  return <div className="social-workspace">
    <section className="card social-intro"><div className="between"><div><h2>Social media workspace</h2><p className="muted">Official account connections, content drafts and approval-controlled publishing.</p></div><span className="state-pill">Phase 5</span></div><p className="muted">OAuth tokens stay on the Cloudflare Worker and are encrypted at rest. Drafts are stored in your encrypted local vault. Connecting an account does not grant permission to publish automatically.</p></section>
    <section className="card"><div className="between"><h3>Official account connections</h3><button className="secondary" onClick={refresh} disabled={busy || !token}>Refresh</button></div>
      <div className="social-provider-grid">{providers.map(item => { const connection = connections.find(c => c.provider === (item.id === "whatsapp" ? "meta" : item.id) && c.connected); return <article className="social-provider" key={item.id}><div className="between"><b>{item.title}</b><span className={connection ? "state-pill good" : "state-pill"}>{connection ? (item.id === "whatsapp" ? "Meta linked" : "Connected") : "Not connected"}</span></div><p>{item.detail}</p><small>{item.scope}</small><div className="actions">{item.id === "meta" ? <button className="primary" disabled={busy || !token} onClick={() => connect("meta")}>{connection ? "Reconnect Meta" : "Connect Meta"}</button> : item.id === "youtube" ? <button className="primary" disabled={busy || !token} onClick={() => connect("youtube")}>{connection ? "Reconnect YouTube" : "Connect YouTube"}</button> : <button className="secondary" disabled={!connections.some(c => c.provider === "meta" && c.connected)} onClick={() => setStatus("WhatsApp Business uses the Meta authorisation. Complete Meta Business setup, verify a business phone number, then enter its Phone Number ID in the composer.")}>Setup details</button>}{connection && item.id !== "whatsapp" && <button className="danger" disabled={busy} onClick={() => disconnect(item.id)}>Disconnect</button>}</div>{connection?.displayName && <small>Account: {connection.displayName}</small>}</article>; })}</div>
      {!token && <p className="muted">Sign in to Life-OS before connecting external accounts.</p>}
    </section>
    <section className="card"><h3>Content composer</h3><p className="muted">Publishing is manual and requires a confirmation each time. YouTube connection and basic channel analytics are available; video upload is not enabled in this phase.</p>
      <label>Destination<select value={platform} onChange={e => { setPlatform(e.target.value); publishKeyRef.current = null; }}><option value="facebook">Facebook Page post</option><option value="instagram">Instagram photo post</option><option value="whatsapp">WhatsApp Business message</option></select></label>
      <label>Draft title<input value={draftTitle} onChange={e => setDraftTitle(e.target.value)} placeholder="Campaign / post title" /></label>
      {platform === "facebook" && <label>Facebook Page ID<input value={pageId} onChange={e => { setPageId(e.target.value); publishKeyRef.current = null; }} placeholder="Your authorised Page ID" /></label>}
      {platform === "instagram" && <><label>Facebook Page ID (linked Instagram account)<input value={pageId} onChange={e => { setPageId(e.target.value); publishKeyRef.current = null; }} placeholder="Page linked to your Instagram professional account" /></label><label>Public image URL<input value={imageUrl} onChange={e => { setImageUrl(e.target.value); publishKeyRef.current = null; }} placeholder="https://… (publicly accessible image)" /></label></>}
      {platform === "whatsapp" && <><label>WhatsApp Business Phone Number ID<input value={phoneId} onChange={e => { setPhoneId(e.target.value); publishKeyRef.current = null; }} placeholder="Business phone-number ID" /></label><label>Recipient number<input value={recipient} onChange={e => { setRecipient(e.target.value); publishKeyRef.current = null; }} placeholder="International format, e.g. 919876543210" /></label></>}
      <label>Planned publish time (local, optional)<input type="datetime-local" value={scheduledAt} onChange={e => setScheduledAt(e.target.value)} /></label>
      <label>Content / message<textarea rows={4} value={message} onChange={e => { setMessage(e.target.value); publishKeyRef.current = null; }} placeholder="Write your post or message…" /></label>
      <div className="actions"><button className="secondary" onClick={saveDraft}>Save draft</button><button className="primary" disabled={busy || !token} onClick={publish}>{busy ? "Working…" : platform === "whatsapp" ? "Approve & send" : "Approve & publish"}</button></div>
      {status && <p className="social-status" role="status">{status}</p>}
      {oauthUrl && <p><a href={oauthUrl} target="_blank" rel="noopener noreferrer">Open provider authorisation</a></p>}
    </section>
    <section className="card"><div className="between"><h3>Saved drafts</h3><span className="state-pill">{drafts.length}</span></div>{drafts.length === 0 ? <p className="muted">No drafts yet. Saved drafts remain on this device until you remove them.</p> : <div className="social-drafts">{drafts.slice().reverse().map((draft: any) => <article key={draft.id}><div className="between"><b>{draft.title}</b><button className="danger" onClick={() => removeDraft(draft.id)}>Delete</button></div><small>{draft.platform} · {draft.status === "planned" && draft.scheduledAt ? `Planned ${new Date(draft.scheduledAt).toLocaleString()}` : `Saved ${new Date(draft.createdAt).toLocaleString()}`}</small><p>{draft.message}</p><button className="secondary" onClick={() => { setPlatform(draft.platform); setDraftTitle(draft.title); setMessage(draft.message); setImageUrl(draft.imageUrl || ""); setPageId(draft.pageId || ""); setPhoneId(draft.phoneId || ""); setRecipient(draft.recipient || ""); setScheduledAt(draft.scheduledAt || ""); publishKeyRef.current = null; }}>Edit in composer</button></article>)}</div>}</section>
    <section className="card"><h3>Social performance</h3><p className="muted">Request recent account-level metrics from the connected platform. Availability depends on approved permissions and account type.</p><label>Analytics source<select value={analyticsTarget} onChange={e => setAnalyticsTarget(e.target.value)}><option value="facebook">Facebook Page</option><option value="instagram">Instagram professional account</option><option value="youtube">YouTube channel</option></select></label>{analyticsTarget !== "youtube" && <label>Facebook Page ID (used to locate the Page and linked Instagram account)<input value={pageId} onChange={e => { setPageId(e.target.value); publishKeyRef.current = null; }} placeholder="Authorised Page ID" /></label>}<button className="secondary" disabled={analyticsBusy || !token} onClick={loadAnalytics}>{analyticsBusy ? "Loading metrics…" : "Load recent analytics"}</button>{analytics && <pre className="social-status">{JSON.stringify(analytics.metrics || analytics, null, 2)}</pre>}</section>
    <section className="card"><div className="between"><h3>Content calendar & activity</h3><span className="state-pill">{activity.length} actions</span></div>{drafts.filter((x: any) => x.scheduledAt).length === 0 ? <p className="muted">No planned content yet. Set a planned publish time when saving a draft.</p> : <div className="social-drafts">{drafts.filter((x: any) => x.scheduledAt).slice().sort((a: any,b: any) => a.scheduledAt.localeCompare(b.scheduledAt)).map((x: any) => <article key={x.id}><b>{x.title}</b><small>{new Date(x.scheduledAt).toLocaleString()} · {x.platform}</small><p>{x.message}</p></article>)}</div>}{activity.length > 0 && <div className="social-drafts">{activity.slice().reverse().slice(0,10).map((x: any) => <article key={x.id}><b>{x.platform} · {x.status}</b><small>{new Date(x.createdAt).toLocaleString()}</small><p>{x.message}</p></article>)}</div>}</section>
    <section className="card"><h3>Important platform limits</h3><ul><li>Meta permissions may require App Review, business verification, and a linked Instagram professional account.</li><li>WhatsApp messaging requires a configured WhatsApp Business Platform account, approved templates for applicable conversations, and recipient consent.</li><li>YouTube OAuth and basic channel analytics are supported; direct video upload is not enabled yet.</li><li>No personal WhatsApp scraping, unofficial automation, bulk unsolicited messaging, or background publishing is supported.</li></ul></section>
  </div>;
}
