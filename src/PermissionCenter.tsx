import { useCallback, useEffect, useState } from "react";
import { Activity, Bell, CloudSun, ExternalLink, HeartPulse, MapPin, Mic, RefreshCw, ShieldCheck, Smartphone } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import type { Dispatch, SetStateAction } from "react";
import type { Data } from "./types";
import { getDigitalWellbeingUsage, getExactAlarmStatus, getPermissionStatus, getNativeNetworkState, getSpeechRecognitionStatus, openAppSettings, openExactAlarmSettings, requestPermission, type DigitalWellbeingUsage, type PermissionName, type PermissionResult } from "./nativeRuntime";

type Row = { id: PermissionName; title: string; detail: string; icon: typeof Mic; result: PermissionResult | null };
const DEFINITIONS: Array<Omit<Row, "result">> = [
  { id: "microphone", title: "Microphone / voice", detail: "Needed for spoken conversations and speech recognition. Requested during initial setup; listening starts only when you enable voice auto-start or start a conversation.", icon: Mic },
  { id: "location", title: "Device location", detail: "Needed only for automatic local weather. Manual city weather does not need location permission.", icon: MapPin },
  { id: "notifications", title: "Notifications", detail: "Needed for scheduled task, medication and check-in reminders. Android notification-channel settings can also block delivery.", icon: Bell },
  { id: "usage-stats", title: "Digital Wellbeing / Usage Access", detail: "Reads app foreground-duration and last-used summaries from Android. It does not read screen contents, keystrokes or notification contents. Requires a separate Android Usage Access setting.", icon: Activity },
  { id: "health-connect", title: "Health Connect", detail: "Opens Android Health Connect so you can grant chosen categories such as steps, sleep, exercise, nutrition and heart rate. Category grants are checked by the Health Connect SDK integration in Phase 2.", icon: HeartPulse },
];
const STATUS: Record<string, string> = {
  "not-requested": "Not requested", granted: "Granted", available: "Provider available · grant required", denied: "Denied", "permanently-denied": "Permanently denied", unavailable: "Unavailable",
};

export default function PermissionCenter({ d, setData }: { d: Data; setData: Dispatch<SetStateAction<Data>> }) {
  const [rows, setRows] = useState<Row[]>(DEFINITIONS.map(row => ({ ...row, result: null })));
  const [busy, setBusy] = useState<PermissionName | "refresh" | null>(null);
  const [message, setMessage] = useState("");
  const [exactAlarm, setExactAlarm] = useState<{ required: boolean; granted: boolean; explanation: string } | null>(null);
  const [network, setNetwork] = useState<{ connected: boolean; type: string } | null>(null);
  const [speechService, setSpeechService] = useState<{ available: boolean; explanation: string } | null>(null);
  const [usageSummary, setUsageSummary] = useState<DigitalWellbeingUsage | null>(null);
  const [usageError, setUsageError] = useState("");
  const [usageBusy, setUsageBusy] = useState(false);
  const refresh = useCallback(async () => {
    setBusy("refresh");
    const updated = await Promise.all(DEFINITIONS.map(async row => ({ ...row, result: await getPermissionStatus(row.id).catch(error => ({ status: "unavailable" as const, canAskAgain: false, explanation: error instanceof Error ? error.message : "Unable to read permission status." })) })));
    setRows(updated);
    const [alarm, connection, speech] = await Promise.all([getExactAlarmStatus().catch(() => null), getNativeNetworkState().catch(() => null), getSpeechRecognitionStatus().catch(() => null)]);
    setExactAlarm(alarm); setNetwork(connection); setSpeechService(speech); setBusy(null);
  }, []);
  useEffect(() => {
    void refresh();
    const onFocus = () => { void refresh(); };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => { window.removeEventListener("focus", onFocus); document.removeEventListener("visibilitychange", onFocus); };
  }, [refresh]);
  const ask = async (permission: PermissionName) => {
    setBusy(permission); setMessage("");
    try {
      const current = rows.find(row => row.id === permission)?.result;
      if (current?.status === "permanently-denied" || current?.canAskAgain === false) {
        await openAppSettings();
        setMessage("Android app settings opened. Allow this permission, return to Life-OS and refresh the status.");
      } else {
        const result = await requestPermission(permission);
        setRows(existing => existing.map(row => row.id === permission ? { ...row, result } : row));
        setMessage(result.status === "granted" ? `${DEFINITIONS.find(x => x.id === permission)?.title} permission granted.` : result.explanation);
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : "Permission request failed."); }
    finally { setBusy(null); await refresh(); }
  };
  const native = Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
  const readUsage = async () => {
    setUsageBusy(true); setUsageError("");
    try { setUsageSummary(await getDigitalWellbeingUsage(7)); }
    catch (error) { setUsageError(error instanceof Error ? error.message : "Could not read Android usage summaries."); }
    finally { setUsageBusy(false); }
  };
  const formatDuration = (ms: number) => {
    const minutes = Math.round(ms / 60000);
    return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  };
  return <section className="card settings permission-center">
    <div className="between"><div><h3><ShieldCheck size={17}/> Permissions & external access</h3><p className="muted">Initial setup covers every relevant supported permission. Android still controls each grant, and you can revoke access at any time. Special access opens its own Android settings screen.</p></div><button className="icon-btn" title="Refresh permission status" disabled={busy !== null} onClick={() => void refresh()}><RefreshCw size={15}/></button></div>
    <div className="permission-list">
      {rows.map(row => {
        const Icon = row.icon; const status = row.result?.status || "not-requested";
        return <div className="permission-row" key={row.id}>
          <span className="permission-icon"><Icon size={18}/></span>
          <div className="grow"><div className="between"><b>{row.title}</b><span className={`state-pill ${(status === "granted" || status === "available") ? "good" : status === "denied" || status === "permanently-denied" ? "bad" : ""}`}>{STATUS[status]}</span></div><small>{row.detail}</small>{row.result?.explanation && <small className="permission-explanation">{row.result.explanation}</small>}</div>
          <div className="permission-actions">
            {status !== "granted" && status !== "unavailable" && <button className="secondary" disabled={busy !== null} onClick={() => void ask(row.id)}>{busy === row.id ? "Opening…" : row.id === "usage-stats" || row.id === "health-connect" || row.result?.canAskAgain === false || status === "permanently-denied" || status === "available" ? "Manage access" : "Request permission"}</button>}
          </div>
        </div>;
      })}
    </div>
    {native && <div className="permission-device-note"><Smartphone size={15}/> Android runtime permissions are checked through the registered native plugin.</div>}
    <div className="permission-row external-access-row">
      <div className="grow"><b>Allow Digital Wellbeing data in AI guidance</b><small>When enabled, the 7-day app foreground-duration summary may be included in your authenticated AI Companion request. It is not copied into the shared research knowledge base. Disabled by default.</small></div>
      <label className="row"><input type="checkbox" checked={d.settings.digitalWellbeingShare === true} onChange={event => setData(current => ({ ...current, settings: { ...current.settings, digitalWellbeingShare: event.target.checked } }))}/> Share with AI</label>
    </div>
    {native && <div className="permission-row external-access-row">
      <div className="grow"><b>Digital Wellbeing usage summary</b><small>Reads on-device foreground-duration summaries for the last seven days after Usage Access is granted. This does not inspect content inside apps.</small>
        {usageSummary && <><small>Total foreground time: <b>{formatDuration(usageSummary.totalForegroundMs)}</b> across {usageSummary.appCount} apps.</small>{usageSummary.apps.slice(0, 8).map(app => <small key={app.packageName}>{app.appName}: {formatDuration(app.foregroundMs)}</small>)}<small>{usageSummary.limitations}</small></>}
        {usageError && <small className="permission-explanation">{usageError}</small>}
      </div>
      <button className="secondary" disabled={usageBusy} onClick={() => void readUsage()}>{usageBusy ? "Reading…" : "Read 7-day summary"}</button>
    </div>}
    {exactAlarm?.required && <div className="permission-row external-access-row"><span className="permission-icon"><Bell size={18}/></span><div className="grow"><div className="between"><b>Exact alarms · Android special access</b><span className={`state-pill ${exactAlarm.granted ? "good" : "bad"}`}>{exactAlarm.granted ? "Available" : "Access needed"}</span></div><small>{exactAlarm.explanation} This is separate from notification permission.</small></div>{!exactAlarm.granted && <button className="secondary" onClick={() => void openExactAlarmSettings().catch(error => setMessage(error instanceof Error ? error.message : "Could not open Alarms & reminders settings."))}>Open settings</button>}</div>}
    <div className="permission-row external-access-row"><span className="permission-icon"><Smartphone size={18}/></span><div className="grow"><b>Internet connectivity</b><small>{network ? (network.connected ? `Connected (${network.type}).` : "No internet network is currently available.") : (navigator.onLine ? "Browser reports an online connection; provider access is checked per request." : "Offline. External weather and research need internet access.")}</small></div><span className={`state-pill ${network?.connected || (!network && navigator.onLine) ? "good" : ""}`}>{network?.connected || (!network && navigator.onLine) ? "Online" : "Offline"}</span></div>
    <div className="permission-row external-access-row"><span className="permission-icon"><Mic size={18}/></span><div className="grow"><b>Speech-recognition service</b><small>{speechService?.explanation || "Checking whether Android or this browser exposes a speech-recognition service."}</small></div><span className={`state-pill ${speechService?.available ? "good" : ""}`}>{speechService ? (speechService.available ? "Available" : "Unavailable") : "Checking"}</span></div>
    <div className="permission-row external-access-row"><span className="permission-icon"><CloudSun size={18}/></span><div className="grow"><b>Weather provider</b><small>Open-Meteo public weather and geocoding APIs. Internet is required; no weather account or OAuth connection is needed.</small></div><span className="state-pill good">No account needed</span></div>
    <div className="permission-row external-access-row"><span className="permission-icon"><ExternalLink size={18}/></span><div className="grow"><b>Online AI gateway</b><small>Requires sign-in, a configured Worker URL and an available AI provider. Local features remain available without it.</small></div><span className="state-pill">Optional</span></div>
    <p className="muted">Health Connect provider availability is not the same as a data-category grant. Phase 1 provides its permission handoff; the Health Connect SDK reader and grant-by-grant status are Phase 2 work. Calendar, contacts and social accounts require separate provider authorisation.</p>
    <div className="actions"><button className="secondary" disabled={busy !== null} onClick={() => void refresh()}>Refresh statuses</button><button className="secondary" onClick={() => void openAppSettings().catch(error => setMessage(error instanceof Error ? error.message : "Could not open Android Settings."))}>Android app settings</button></div>
    {message && <p className="muted" role="status">{message}</p>}
  </section>;
}
