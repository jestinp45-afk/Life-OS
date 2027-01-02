import { useCallback, useEffect, useState } from "react";

type Props = { token: string; notify: (message: string) => void };
type CalendarEvent = { id: string; summary?: string; description?: string; htmlLink?: string; status?: string; start?: { dateTime?: string; date?: string }; end?: { dateTime?: string; date?: string } };
const BASE = (import.meta.env.VITE_AI_WORKER_URL as string | undefined)?.replace(/\/+$/, "") || "";

async function calendarApi(token: string, path: string, body?: unknown) {
  if (!BASE) throw new Error("Configure VITE_AI_WORKER_URL in the app build environment first.");
  if (!token) throw new Error("Sign in to Life-OS before connecting Google Calendar.");
  const response = await fetch(`${BASE}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(25000),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || `Calendar service returned ${response.status}.`);
  return result;
}

function localDateTime(value: Date): string {
  const offset = value.getTimezoneOffset() * 60000;
  return new Date(value.getTime() - offset).toISOString().slice(0, 16);
}

export default function CalendarIntegration({ token, notify }: Props) {
  const [connected, setConnected] = useState(false);
  const [account, setAccount] = useState("");
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [oauthUrl, setOauthUrl] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [start, setStart] = useState(() => localDateTime(new Date(Date.now() + 3600000)));
  const [end, setEnd] = useState(() => localDateTime(new Date(Date.now() + 7200000)));

  const refresh = useCallback(async () => {
    if (!token) { setConnected(false); setEvents([]); return; }
    try {
      const connection = await calendarApi(token, "/api/calendar/connection");
      setConnected(connection.connected === true);
      setAccount(connection.displayName || "Google Calendar");
      if (connection.connected === true) setOauthUrl("");
      if (connection.connected) {
        const result = await calendarApi(token, "/api/calendar/events?maxResults=12");
        setEvents(Array.isArray(result.events) ? result.events : []);
      } else setEvents([]);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Calendar connection status could not be loaded.");
    }
  }, [token]);
  useEffect(() => { void refresh(); }, [refresh]);

  const connect = async () => {
    setBusy(true); setStatus(""); setOauthUrl("");
    let waitingForPopup = false;
    try {
      const result = await calendarApi(token, "/api/calendar/oauth/start", {});
      setOauthUrl(String(result.url || ""));
      const popup = window.open(result.url, "lifeos-google-calendar", "popup,width=620,height=760");
      if (!popup) setStatus("The sign-in window was blocked. Open the authorisation link below, then return here and refresh the connection.");
      else {
        waitingForPopup = true;
        setStatus("Complete Google authorisation. Life-OS will check the connection when the window closes.");
        let checks = 0;
        const timer = window.setInterval(async () => {
          checks += 1;
          if (popup.closed || checks >= 30) {
            window.clearInterval(timer);
            await refresh();
            setBusy(false);
          }
        }, 2000);
      }
    } catch (error) { setStatus(error instanceof Error ? error.message : "Google Calendar connection could not start."); }
    finally { if (!waitingForPopup) setBusy(false); }
  };

  const loadEvents = async () => {
    setBusy(true); setStatus("Refreshing upcoming events…");
    try { const result = await calendarApi(token, "/api/calendar/events?maxResults=12"); setEvents(result.events || []); setStatus(`${(result.events || []).length} upcoming event(s) loaded from Google Calendar.`); }
    catch (error) { setStatus(error instanceof Error ? error.message : "Calendar events could not be loaded."); }
    finally { setBusy(false); }
  };

  const createEvent = async () => {
    if (!title.trim()) { setStatus("Enter an event title."); return; }
    const startDate = new Date(start), endDate = new Date(end);
    if (!Number.isFinite(startDate.getTime()) || !Number.isFinite(endDate.getTime()) || endDate <= startDate) { setStatus("Choose a valid end time after the start time."); return; }
    if (!window.confirm(`Create “${title.trim()}” in your connected Google Calendar?\n\n${startDate.toLocaleString()} – ${endDate.toLocaleString()}`)) return;
    setBusy(true); setStatus("Creating the approved calendar event…");
    const actionKey = crypto.randomUUID();
    try {
      const result = await calendarApi(token, "/api/calendar/events/create", {
        idempotencyKey: actionKey,
        summary: title.trim(), description: description.trim(),
        start: startDate.toISOString(), end: endDate.toISOString(),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      });
      setStatus(result.replayed ? "This previously confirmed event action was already completed; no duplicate was created." : "Google Calendar confirmed the event was created.");
      setTitle(""); setDescription(""); await loadEvents(); notify("Google Calendar confirmed the event creation.");
    } catch (error) {
      const receipt = await calendarApi(token, `/api/actions/status?key=${encodeURIComponent(actionKey)}`).catch(() => null);
      if (receipt?.status === "succeeded") { setStatus("The action ledger confirms Google Calendar completed this event creation. Refreshing the list."); await loadEvents(); }
      else if (receipt?.status === "pending" || receipt?.status === "outcome-unknown") setStatus("Google Calendar's result is not yet conclusive. Check your calendar before approving another attempt; Life-OS will not repeat it automatically.");
      else setStatus(error instanceof Error ? error.message : "Event creation failed. Check your calendar before attempting another event if the result was uncertain.");
    }
    finally { setBusy(false); }
  };

  const editEvent = async (event: CalendarEvent) => {
    if (!event.id) return;
    const summary = window.prompt("Update event title", event.summary || "");
    if (summary === null) return;
    if (!summary.trim()) { setStatus("An event title cannot be empty."); return; }
    const description = window.prompt("Update event description (leave blank to clear it)", event.description || "");
    if (description === null) return;
    if (!window.confirm(`Save the approved changes to “${summary.trim()}” in Google Calendar?`)) return;
    setBusy(true); setStatus("Updating the approved calendar event…");
    const actionKey = crypto.randomUUID();
    try {
      await calendarApi(token, "/api/calendar/events/update", { id: event.id, summary: summary.trim(), description, idempotencyKey: actionKey });
      setStatus("Google Calendar confirmed the event update."); await loadEvents(); notify("Google Calendar confirmed the event update.");
    } catch (error) {
      const receipt = await calendarApi(token, `/api/actions/status?key=${encodeURIComponent(actionKey)}`).catch(() => null);
      if (receipt?.status === "succeeded") { setStatus("The action ledger confirms Google Calendar completed this update. Refreshing the list."); await loadEvents(); }
      else if (receipt?.status === "pending" || receipt?.status === "outcome-unknown") setStatus("The update result is not conclusive. Check Google Calendar before approving another attempt; Life-OS will not repeat it automatically.");
      else setStatus(error instanceof Error ? error.message : "Event update failed. Verify the event in Google Calendar before retrying.");
    }
    finally { setBusy(false); }
  };

  const deleteEvent = async (event: CalendarEvent) => {
    if (!event.id || !window.confirm(`Delete “${event.summary || "this event"}” from Google Calendar? This removes the event from the calendar.`)) return;
    setBusy(true); setStatus("Deleting the approved calendar event…");
    const actionKey = crypto.randomUUID();
    try {
      await calendarApi(token, "/api/calendar/events/delete", { id: event.id, idempotencyKey: actionKey });
      setStatus("Google Calendar confirmed the event deletion."); await loadEvents(); notify("Google Calendar confirmed the event deletion.");
    } catch (error) {
      const receipt = await calendarApi(token, `/api/actions/status?key=${encodeURIComponent(actionKey)}`).catch(() => null);
      if (receipt?.status === "succeeded") { setStatus("The action ledger confirms Google Calendar completed this deletion. Refreshing the list."); await loadEvents(); }
      else if (receipt?.status === "pending" || receipt?.status === "outcome-unknown") setStatus("The deletion result is not conclusive. Check Google Calendar before approving another attempt; Life-OS will not repeat it automatically.");
      else setStatus(error instanceof Error ? error.message : "Event deletion failed. Verify the event in Google Calendar before retrying.");
    }
    finally { setBusy(false); }
  };

  const disconnect = async () => {
    if (!window.confirm("Disconnect Google Calendar? This removes the encrypted token stored by Life-OS; it does not delete your calendar events.")) return;
    setBusy(true);
    try { await calendarApi(token, "/api/calendar/disconnect", {}); setConnected(false); setEvents([]); setStatus("Google Calendar disconnected. Your Google events were not deleted."); }
    catch (error) { setStatus(error instanceof Error ? error.message : "Calendar disconnect failed."); }
    finally { setBusy(false); }
  };

  return <section className="card calendar-integration" aria-label="Google Calendar integration">
    <div className="between"><div><b>Google Calendar</b><small className="muted">Official Google OAuth · approval-controlled event changes</small></div><span className={connected ? "state-pill good" : "state-pill"}>{connected ? "Connected" : token ? "Not connected" : "Sign in required"}</span></div>
    <p className="muted">Life-OS can read upcoming events and create, edit or delete events after confirmation. OAuth access is stored encrypted on your Worker; calendar event content is not copied into the local vault by this panel.</p>
    {!connected ? <><button className="secondary" disabled={busy || !token} onClick={() => void connect()}>{busy ? "Connecting…" : "Connect Google Calendar"}</button>{oauthUrl && <p><a href={oauthUrl} target="_blank" rel="noopener noreferrer">Open Google authorisation</a></p>}</> : <>
      <div className="between"><span><b>{account}</b></span><div className="actions"><button className="secondary" disabled={busy} onClick={() => void loadEvents()}>Refresh</button><button className="danger" disabled={busy} onClick={() => void disconnect()}>Disconnect</button></div></div>
      <div className="calendar-event-list">{events.length ? events.map(event => <article className="list-row" key={event.id}><span className="grow"><b>{event.summary || "Untitled event"}</b><small>{event.start?.dateTime ? new Date(event.start.dateTime).toLocaleString() : event.start?.date || "Date not supplied"}{event.end?.dateTime ? ` – ${new Date(event.end.dateTime).toLocaleTimeString()}` : ""}</small>{event.htmlLink && <small><a href={event.htmlLink} target="_blank" rel="noopener noreferrer">Open in Google Calendar</a></small>}</span><button className="secondary" disabled={busy} onClick={() => void editEvent(event)}>Edit</button><button className="danger" disabled={busy} onClick={() => void deleteEvent(event)}>Delete</button></article>) : <p className="muted">No upcoming events were returned.</p>}</div>
      <details><summary>Create a calendar event</summary>
        <div className="fields"><label>Event title<input value={title} onChange={event => setTitle(event.target.value)} maxLength={200} /></label><label>Description<textarea rows={2} value={description} onChange={event => setDescription(event.target.value)} maxLength={2000} /></label><label>Starts<input type="datetime-local" value={start} onChange={event => setStart(event.target.value)} /></label><label>Ends<input type="datetime-local" value={end} onChange={event => setEnd(event.target.value)} /></label></div>
        <button className="primary" disabled={busy || !title.trim()} onClick={() => void createEvent()}>Review and create event</button>
      </details>
    </>}
    {status && <p className="muted" role="status">{status}</p>}
  </section>;
}
