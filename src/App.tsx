import { useEffect, useRef, useState } from "react";
import { BrainCircuit, Bot, CalendarDays, HeartPulse, Wallet, GraduationCap, BookOpen, Users, Files, ChartNoAxesCombined, Settings, Plus, Play, Send, Download, Trash2, Pencil, Apple, Pill, Moon, Smile, BriefcaseBusiness, Smartphone, FileText, X, Bell, BellOff, Activity, Mic, MicOff, CloudSun, Search } from "lucide-react";
import { AGENTS, NAV, initial } from "./data";
import { load, save, backup, restore, clearData, expectAway, secureStore } from "./storage";
import { runAll, brainReply, byPriority } from "./agents/engine";
import { buildPersonalIntelligence, feedbackForReply } from "./agents/intelligence";
import { buildProactiveBrief } from "./agents/proactive";
import { coordinateAgents } from "./agents/collaboration";
import { buildCentralOrchestration } from "./agents/orchestration";
import { sharedGroups, GROUPS } from "./agents/online";
import { buildPatterns } from "./patterns";
import { isToday, thisMonth, today, weekStart } from "./dates";
import { toggleTask } from "./tasks";
import { syncReminders } from "./reminders";
import Coach from "./Coach";
import { extract } from "./extract";
import { FORMS, defaults, type Kind, type ListKey } from "./forms";
import { Findings, Report, Setting } from "./parts";
import { TextToSpeech } from "@capacitor-community/text-to-speech";
import { total, uid } from "./util";
import More from "./More";
import type { Data, AgentId, Task, Action, Profile } from "./types";
import { getWeather } from "./integrations";
import { createMemory, normaliseMemory, searchMemories, type MemoryCategory, type MemoryScope } from "./memory";
import { buildAdaptiveSummary } from "./adaptive";
import { startVoiceCapture, resolveSpeechLanguage } from "./voice";
import Phase11to13 from "./Phase11to13";

const icons: any = { more: Wallet, today: Activity, home: CalendarDays, brain: BrainCircuit, agents: Bot, day: CalendarDays, health: HeartPulse, finance: Wallet, study: GraduationCap, spiritual: BookOpen, personal: Users, research: Files, reports: ChartNoAxesCombined, settings: Settings };
const mark = (log: string[] | undefined, date: string, on: boolean) => [...(log || []).filter(x => x !== date), ...(on ? [date] : [])].slice(-90);

const HUBS: [string, string, AgentId[]][] = [
  ["work", "Productivity & Education", ["routine", "study", "career"]],
  ["health", "Health & Wellness", ["health", "medication", "diet", "sleep", "wellness", "skincare"]],
  ["lifestyle", "Daily Lifestyle", ["activity"]],
  ["personal", "Personal Management", ["finance", "relationships", "spiritual", "digital"]],
  ["intel", "Intelligence & Protection", ["market", "documents", "privacy"]],
];

export default function App() {
  const [tab, setTab] = useState("chat");
  const [agent, setAgent] = useState<AgentId>("routine");
  const hub = HUBS.find(h => h[2].includes(agent))?.[0] ?? "work";
  const [d, setData] = useState<Data>(load);
  const [page, setPage] = useState("brain");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [filter, setFilter] = useState("All");
  const [modal, setModal] = useState<Kind | "">("");
  const [form, setForm] = useState<any>({});
  const [day, setDay] = useState(today);
  const [wake, setWake] = useState(0);
  const [memo, setMemo] = useState("");
  const [memoCategory, setMemoCategory] = useState<MemoryCategory>("preference");
  const [memoScope, setMemoScope] = useState<MemoryScope>("private");
  const [memorySearch, setMemorySearch] = useState("");
  const [integrationBusy, setIntegrationBusy] = useState(false);
  const [integrationStatus, setIntegrationStatus] = useState("");
  const [weatherSummary, setWeatherSummary] = useState("");
  const [listening, setListening] = useState(false);
  const voiceStopRef = useRef<(() => void) | null>(null);
  const intelligence = buildPersonalIntelligence(d);
  const proactive = buildProactiveBrief(d);

  useEffect(() => save(d), [d]);
  useEffect(() => () => { voiceStopRef.current?.(); }, []);
  // An unfinished form survives the auto-lock.
  const [draftRead, setDraftRead] = useState(false);
  useEffect(() => {
    secureStore.getItem("draft").then(saved => {
      if (saved) {
        const draft = JSON.parse(saved);
        if (draft.modal in FORMS) { setForm(draft.form); setModal(draft.modal); }
      }
    }).catch(() => {}).finally(() => setDraftRead(true));
  }, []);
  useEffect(() => {
    if (!draftRead) return;
    const job = modal ? secureStore.setItem("draft", JSON.stringify({ modal, form })) : secureStore.removeItem("draft");
    job.catch(() => {});
  }, [draftRead, modal, form]);
  useEffect(() => {
    // Refresh dates and reminders when the app comes back to the front, and after midnight.
    const onShow = () => { if (document.visibilityState === "visible") { setDay(today()); setWake(n => n + 1); } };
    document.addEventListener("visibilitychange", onShow);
    const timer = setInterval(() => setDay(today()), 60000);
    return () => { document.removeEventListener("visibilitychange", onShow); clearInterval(timer); };
  }, []);
  useEffect(() => {
    syncReminders(d).then(problem => { if (problem) setToast(problem); });
  }, [d.tasks, d.medications, d.settings.notifications, d.settings.session, day, wake]);
  useEffect(() => {
    if (!toast) return;
    const x = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(x);
  }, [toast]);

  const patch = (x: Partial<Data>) => setData(a => ({ ...a, ...x }));
  const settings = (x: Partial<Data["settings"]>) => setData(a => ({ ...a, settings: { ...a.settings, ...x } }));
  const update = (list: ListKey, id: string, changes: any) => setData(a => ({ ...a, [list]: (a[list] as any[]).map(r => (r.id === id ? { ...r, ...changes } : r)) }));
  const remove = (list: ListKey, id: string) => {
    if (confirm("Delete this entry?")) setData(a => ({ ...a, [list]: (a[list] as any[]).filter(r => r.id !== id) }));
  };

  const open = (kind: Kind, preset: any = {}) => { setForm({ ...defaults(kind), ...preset }); setModal(kind); };
  const close = () => { setModal(""); setForm({}); };
  const saveForm = () => {
    if (!modal) return;
    const { list, fields } = FORMS[modal];
    const missing = fields.find(f => f.required && !String(form[f.k] ?? "").trim());
    if (missing) { setToast(`Please fill in: ${missing.label}`); return; }
    const record = { ...form };
    for (const f of fields) if (f.type === "number" && record[f.k] !== undefined && record[f.k] !== "") record[f.k] = Number(record[f.k]);
    if (record.id) update(list, record.id, record);
    else {
      record.id = uid();
      if (modal === "task" || modal === "study") record.done = false;
      if (modal === "goal") record.progress = 0;
      if (modal === "med") { record.takenAt = null; record.takenLog = []; record.createdOn = today(); }
      if (modal === "habit") { record.history = []; record.createdOn = today(); }
      if (modal === "journal") record.category = "personal";
      if (modal === "skincare" || modal === "relationship") record.category = modal;
      setData(a => ({ ...a, [list]: [record, ...(a[list] as any[])] }));
    }
    close();
  };

  const run = (ids?: AgentId[]) => {
    const runs = runAll(d, ids);
    const reviewed = new Set(runs.map(r => r.agentId));
    const findings = [...runs.flatMap(r => r.findings), ...d.findings.filter(f => !reviewed.has(f.agentId))].sort(byPriority);
    patch({ runs: [...runs, ...d.runs].slice(0, 100), findings });
    setToast(runs.length === 1 ? `Review done: ${runs[0].summary}.` : `${runs.length} agent reviews completed.`);
  };

  const send = async (preset?: string, options: { agent?: AgentId; deep?: boolean } = {}) => {
    const msg = (preset ?? q).trim();
    if (!msg || busy) return;
    setData(a => ({ ...a, chats: [...a.chats, { id: uid(), role: "user", content: msg, shared: undefined }].slice(-200) }));
    if (!preset) setQ("");
    setPage("brain");
    setTab("chat");
    setBusy(true);
    let reply = "";
    let suggestions: Action[] = [];
    try {
        suggestions = extract(msg);
        const wantsCoordination = /coordinate|collaborat|across (my|all)|whole life|balanced plan|weekly plan|daily plan|workload/i.test(msg);
        const wantsProactivePlan = /tomorrow|next seven days|next 7 days|schedule conflict|balanced plan|workload risk/i.test(msg);
        if (suggestions.length) reply = "I picked out these details. Add the correct ones and the agent will report back.";
        else if (wantsCoordination) {
          const plan = coordinateAgents(d, msg, sharedGroups(d));
          const proposals = plan.proposals.map(p => `• ${p.agentName} (${p.priority}): ${p.recommendation}\n  Why: ${p.rationale}`).join("\n");
          const conflicts = plan.conflicts.map(c => `• ${c.description} Resolution: ${c.resolution}`).join("\n") || "• No cross-domain conflicts detected.";
          reply = `Central Brain collaboration review\n\n${plan.summary}\n\nSpecialist proposals\n${proposals || "• No proposals from the currently permitted records."}\n\nConflicts\n${conflicts}\n\nGovernance\n${plan.governance.map(x => `• ${x}`).join("\n")}\n\nThese are recommendations only. No agent contacted another agent and no records were changed.`;
        } else if (/orchestrat|prioriti[sz]e|central brain plan|make my plan|plan my day|plan my week/i.test(msg)) {
          const plan = buildCentralOrchestration(d, msg, sharedGroups(d));
          const chosen = plan.selected.map((x, i) => `${i + 1}. [${x.priority}] ${x.title} · ${x.date}${x.time ? ` ${x.time}` : ""}\n   ${x.reason}`).join("\n");
          const deferred = plan.deferred.map(x => `• ${x.title} · ${x.date}`).join("\n") || "• None";
          reply = `Central Brain coordinated plan\n\n${plan.summary}\n\nPriority review\n${chosen || "No permitted commitments found."}\n\nDeferred\n${deferred}\n\nConflicts\n${plan.conflicts.map(x => `• ${x}`).join("\n") || "• No conflicts detected."}\n\nSafeguards\n${plan.safeguards.map(x => `• ${x}`).join("\n")}\n\nThis is a review plan only. Nothing was changed.`;
        } else if (wantsProactivePlan) {
          const brief = buildProactiveBrief(d);
          const signals = brief.signals.length ? brief.signals.map(x => `• ${x.title}: ${x.detail}`).join("\n") : "• No urgent conflicts were found in the records available.";
          const steps = brief.tomorrow.suggestions.length ? brief.tomorrow.suggestions.map(x => `• ${x}`).join("\n") : "• No dated tasks or study deadlines are recorded for tomorrow.";
          reply = `Proactive planning review\n\n${brief.summary}\n\nSignals\n${signals}\n\nTomorrow\n${brief.tomorrow.openTasks} open tasks · ${brief.tomorrow.studyDeadlines} study deadlines\n${steps}\n\nI have not changed your records. This is a local rules-based planning aid; check the dates and adjust anything that no longer applies.`;
        } else reply = brainReply(msg, d);
    } catch (e) {
      reply = `Local assistant fallback (${e instanceof Error ? e.message : e}):\n\n${brainReply(msg, d)}`;
    }
    const agentName = AGENTS.find(a => a.id === options.agent)?.name;
    setData(a => ({ ...a, chats: [...a.chats, { id: uid(), role: "assistant", content: reply, agent: agentName, actions: suggestions, shared: undefined }].slice(-200) }));
    setBusy(false);
  };

  // Nothing the AI suggests is saved until it is approved here.
  const decide = (chatId: string, action: Action, approve: boolean) => setData(a => {
    const chat = a.chats.find(c => c.id === chatId);
    if (chat?.actions?.find((x: Action) => x.id === action.id)?.status !== undefined) return a;
    const chats = a.chats.map(c => c.id === chatId ? { ...c, actions: c.actions.map((x: Action) => x.id === action.id ? { ...x, status: approve ? "added" : "skipped" } : x) } : c);
    if (!approve) return { ...a, chats };
    if (action.type === "memory") return { ...a, chats, memory: [{ id: uid(), text: action.text }, ...a.memory] };
    if (action.type === "record") {
      const next = { ...a, chats, [action.list]: [{ id: uid(), ...action.data }, ...a[action.list]] };
      const found = runAll(next, [action.agent]).flatMap(r => r.findings).map(f => `${f.title}: ${f.detail}`).join("\n");
      const name = AGENTS.find(x => x.id === action.agent)?.name;
      return { ...next, chats: [...chats, { id: uid(), role: "assistant", agent: name, content: `Saved. ${found || "Nothing needs attention."}` }].slice(-200) };
    }
    const { title, due, time, priority, repeat } = action;
    return { ...a, chats, tasks: [{ id: uid(), title, due, time, priority, repeat, area: "Personal", done: false, remind: true }, ...a.tasks] };
  });

  const checkWeather = async () => {
    setIntegrationBusy(true); setIntegrationStatus("Requesting location permission and checking weather…");
    try { const weather = await getWeather(); const summary = `${weather.temperature}°C · feels like ${weather.apparentTemperature}°C · wind ${weather.windSpeed} km/h`; setWeatherSummary(summary); settings({ sky: summary, weatherUpdatedAt: new Date().toISOString() }); setIntegrationStatus("Weather updated. Your coordinates are not saved."); }
    catch (error) { setIntegrationStatus(error instanceof Error ? error.message : String(error)); }
    finally { setIntegrationBusy(false); }
  };
  const toggleVoice = () => {
    if (listening) { voiceStopRef.current?.(); voiceStopRef.current = null; setListening(false); return; }
    setListening(true);
    voiceStopRef.current = startVoiceCapture(text => { setQ(text); setToast("Voice captured. Review the text and press Send when ready."); }, message => { setToast(message); setListening(false); }, () => { setListening(false); voiceStopRef.current = null; }, d.settings.profile.language);
  };
  const addMemory = () => {
    if (!memo.trim()) return;
    patch({ memory: [createMemory(memo, memoCategory, memoScope), ...d.memory] }); setMemo("");
  };
  const editMemory = (row: any) => {
    const next = prompt("Edit this memory", String(row.text || ""));
    if (next === null) return;
    if (!next.trim()) { setToast("Memory text cannot be empty."); return; }
    patch({ memory: d.memory.map((item: any) => item.id === row.id ? { ...normaliseMemory(item), text: next.trim().slice(0, 1000), updatedAt: new Date().toISOString() } : item) });
  };

  const profileField = (k: keyof Profile, label: string, type = "text", options?: string[]) => (
    <label>{label}
      {options
        ? <select value={d.settings.profile[k]} onChange={e => settings({ profile: { ...d.settings.profile, [k]: e.target.value } })}>{options.map(o => <option key={o} value={o}>{o}</option>)}</select>
        : <input type={type} value={d.settings.profile[k] ?? ""} onChange={e => settings({ profile: { ...d.settings.profile, [k]: e.target.value.slice(0, 500) } })} />}
    </label>
  );

  const actions = (kind: Kind, row: any) => (
    <>
      <button className="icon-btn" title="Edit" onClick={() => open(kind, row)}><Pencil size={13} /></button>
      <button className="icon-btn" title="Delete" onClick={() => remove(FORMS[kind].list, row.id)}><Trash2 size={13} /></button>
    </>
  );
  const card = (title: string, icon: any, rows: any[], kind: Kind, text: (r: any) => string, extra?: (r: any) => any) => (
    <div className="card">
      <h3>{icon}{title}</h3>
      {rows.length ? rows.map(r => (
        <div className="list-row" key={r.id}>
          <span className="grow">{text(r)}</span>
          {extra?.(r)}
          {actions(kind, r)}
        </div>
      )) : <p className="muted">No entries yet.</p>}
    </div>
  );
  const progress = (g: any) => (
    <>
      <button className="icon-btn" title="Less progress" onClick={() => update("goals", g.id, { progress: Math.max(0, Number(g.progress || 0) - 10) })}>−</button>
      <button className="icon-btn" title="More progress" onClick={() => update("goals", g.id, { progress: Math.min(100, Number(g.progress || 0) + 10) })}>+</button>
    </>
  );
  const goalText = (g: any) => `${g.title}${g.target ? " · by " + g.target : ""} · ${g.progress || 0}%`;

  const addButton = (label: string, kind: Kind, preset?: any) => <button className="secondary" onClick={() => open(kind, preset)}><Plus size={14} />{label}</button>;
  const head = (title: string, sub: string) => <div className="head"><div><small>LIFE OS WORKSPACE</small><h1>{title}</h1><p>{sub}</p></div></div>;
  const stat = (title: string, value: any, sub: string) => <div className="card stat"><small>{title}</small><b>{value}</b><span>{sub}</span></div>;

  const taskRow = (t: Task) => (
    <div className="row" key={t.id}>
      <input type="checkbox" checked={t.done} onChange={e => patch({ tasks: toggleTask(d.tasks, t.id, e.target.checked, uid()) })} />
      <div className="grow"><b>{t.title}</b><small>{t.area} · {t.due} · {t.time}{t.repeat !== "None" ? " · " + t.repeat : ""}</small></div>
      <em className={t.priority}>{t.priority}</em>
      <button className={"icon-btn" + (t.remind ? " on" : "")} title={t.remind ? "Reminder on" : "Reminder off"} onClick={() => { update("tasks", t.id, { remind: !t.remind }); setToast(t.remind ? "Reminder off." : "Reminder on. It rings in the Android app."); }}>
        {t.remind ? <Bell size={13} /> : <BellOff size={13} />}
      </button>
      {actions("task", t)}
    </div>
  );

  const pending = d.tasks.filter(t => !t.done);
  const done = d.tasks.filter(t => t.done);
  const doneOn = (t: Task) => t.completedOn || t.due;
  const sorted = [...d.tasks].sort((a, b) => Number(a.done) - Number(b.done) || (a.due + a.time).localeCompare(b.due + b.time));
  const month = thisMonth();
  const habitBox = (h: any) => <input type="checkbox" checked={h.doneOn === today()} onChange={e => update("habits", h.id, { doneOn: e.target.checked ? today() : null, history: mark(h.history, today(), e.target.checked), createdOn: h.createdOn || today() })} />;
  const patterns = buildPatterns(d);
  const sharing = GROUPS.filter(g => sharedGroups(d).includes(g[0])).map(g => g[1]);

  const formModal = modal !== "" && (
    <div className="shade">
      <div className="modal">
        <div className="between"><h2>{form.id ? "Edit" : "Add"} {FORMS[modal].name}</h2><button onClick={close}><X /></button></div>
        <div className="fields">
          {FORMS[modal].fields.map(f => (
            <label key={f.k}>{f.label}
              {f.options ? (
                <select value={form[f.k] ?? ""} onChange={e => setForm({ ...form, [f.k]: e.target.value })}>
                  {f.options.map(o => <option key={o} value={o}>{o || "—"}</option>)}
                </select>
              ) : f.type === "checkbox" ? (
                <input type="checkbox" checked={!!form[f.k]} onChange={e => setForm({ ...form, [f.k]: e.target.checked })} />
              ) : (
                <input type={f.type || "text"} value={form[f.k] ?? ""} onChange={e => setForm({ ...form, [f.k]: e.target.value })} />
              )}
            </label>
          ))}
          {modal === "document" && (
            <label>Attach TXT / Markdown / CSV
              <input type="file" onClick={expectAway} accept=".txt,.md,.csv,text/plain,text/markdown,text/csv" onChange={async e => {
                const file = e.target.files?.[0];
                if (!file) return;
                const content = await file.text();
                setForm((f: any) => ({ ...f, name: f.name || file.name, notes: content.slice(0, 40000) }));
              }} />
            </label>
          )}
        </div>
        <div className="between"><button className="secondary" onClick={close}>Cancel</button><button className="primary" onClick={saveForm}>Save</button></div>
      </div>
    </div>
  );

  return (
    <div className={`app ${d.settings.theme}`}>
      <aside>
        <div className="logo">L<span>IFE OS</span></div>
        <nav>{NAV.map(([id, label]) => { const I = icons[id]; return <button key={id} className={page === id ? "active" : ""} onClick={() => setPage(id)}><I size={17} />{label}</button>; })}</nav>
        <small className="aside-foot">Local-first · {d.settings.online ? "Online selected" : "Offline mode"}</small>
      </aside>
      <main>
        <header><b>{NAV.find(x => x[0] === page)?.[1]}</b><span>{new Date().toLocaleDateString()}</span></header>
        <section>
          {page === "brain" && <div className="filters">{[["today", "Today"], ["chat", "Chat"], ["reports", "Reports"]].map(([id, name]) => <button key={id} className={tab === id ? "chosen" : ""} onClick={() => setTab(id)}>{name}</button>)}</div>}
          {page === "brain" && tab === "today" && <Coach d={d} setData={setData} />}

          {page === "brain" && tab === "chat" && <>
            {head("AI Central Brain", "Main conversation and coordinated recommendations.")}
            <div className="brain card">
              <div className="between"><b><BrainCircuit /> Central Brain</b><span>{"Offline rules"}</span></div>
              {d.settings.online && <p className="muted">Shared with AI: {sharing.length ? sharing.join(", ") : "no saved data (choose in Settings)"}</p>}
              <div className="actions">
                <button className="secondary" disabled={busy} onClick={() => send("Analyse my patterns and suggest a plan that fits my style.", { deep: true })}>Analyse my patterns</button>
                <button className="secondary" disabled={busy} onClick={() => send("Plan my day around my style and priorities.")}>Plan my day</button>
                {d.chats.length > 0 && <button className="secondary" onClick={() => { if (confirm("Clear the conversation?")) patch({ chats: [] }); }}>Clear chat</button>}
              </div>
              <div className="messages">
                {d.chats.length === 0 && <div className="welcome"><BrainCircuit size={42} /><h2>What would you like to organise?</h2><p>Ask about your day, health habits, finances, study plan or personal goals.</p>{["Plan my day", "Give me a progress report", "Help balance study and sleep"].map(s => <button key={s} className="secondary" onClick={() => setQ(s)}>{s}</button>)}</div>}
                {d.chats.map(m => (
                  <div key={m.id} className={"bubble " + m.role}>
                    <small>{m.role === "user" ? "YOU" : (m.agent || "Central Brain").toUpperCase()}</small>
                    <p>{m.content}</p>
                    {m.role === "assistant" && <div className="actions">
                      <button className="secondary" onClick={() => TextToSpeech.speak({ text: m.content, lang: resolveSpeechLanguage(d.settings.profile.language, navigator.language) }).catch(() => setToast("Voice is not available."))}>Listen</button>
                      <button className="secondary" aria-label="This response was helpful" onClick={() => patch({ feedback: feedbackForReply(d, m.id, "helpful") })}>Helpful</button>
                      <button className="secondary" aria-label="This response was not helpful" onClick={() => patch({ feedback: feedbackForReply(d, m.id, "not-helpful") })}>Not helpful</button>
                    </div>}
                    {(m.actions || []).map((a: Action) => (
                      <div className="suggestion" key={a.id}>
                        <span>{a.type === "task" ? `Task: ${a.title} · ${a.due} ${a.time}${a.repeat !== "None" ? " · " + a.repeat : ""}` : a.type === "record" ? a.label : `Remember: ${a.text}`}</span>
                        {a.status ? <em>{a.status === "added" ? "Added" : "Skipped"}</em> : <>
                          <button className="primary" onClick={() => decide(m.id, a, true)}>Add</button>
                          <button className="secondary" onClick={() => decide(m.id, a, false)}>Skip</button>
                        </>}
                      </div>
                    ))}
                  </div>
                ))}
                {busy && <p>Thinking…</p>}
              </div>
              <form onSubmit={e => { e.preventDefault(); send(); }}><input value={q} onChange={e => setQ(e.target.value)} placeholder="Ask your Central Brain…" /><button type="button" className="secondary" aria-label={listening ? "Stop voice input" : "Start voice input"} onClick={toggleVoice}>{listening ? <MicOff size={16} /> : <Mic size={16} />}</button><button className="primary"><Send size={16} /></button></form>
              <small className="muted">AI can be wrong. Check important advice. Nothing is saved without your approval.</small>
            </div>
            <div className="between"><h2>Coordinated recommendations</h2><button className="primary" onClick={() => run()}>Run all agents</button></div>
            <Findings findings={d.findings.slice(0, 10)} />
          </>}

          {page === "agents" && <>
            <div className="filters">{AGENTS.map(a => <button key={a.id} className={agent === a.id ? "chosen" : ""} onClick={() => setAgent(a.id)}>{a.name}</button>)}</div>
            {AGENTS.filter(a => a.id === agent).map(a => <div className="card" key={a.id}><h3>{a.name}</h3><p>{a.description}</p><div className="actions"><button className="secondary" onClick={() => run([a.id])}>Run agent</button>{d.settings.online && <button className="primary" disabled={busy} onClick={() => send(`As my ${a.name} agent, review my records and give your top advice.`, { agent: a.id })}>Ask AI</button>}</div></div>)}
            <Findings findings={d.findings.filter(x => x.agentId === agent)} />
          </>}

          {page === "agents" && hub === "work" && <>
            {head("My Day", "Timetable, tasks, routines and reminders.")}
            <div className="actions">{addButton("Add task", "task")}<button className="secondary" onClick={() => setPage("settings")}><Bell size={14} /> Reminder settings</button></div>
            <div className="stats">{stat("Open", pending.length, "Tasks")}{stat("Completed", done.length, "Tasks")}{stat("Due today", pending.filter(t => t.due === today()).length, "Tasks")}</div>
            <div className="card">{sorted.map(taskRow)}</div>
            <h2>Daily routines & habits</h2>
            {addButton("Add habit", "habit")}
            <div className="card">{d.habits.map(h => <div className="row" key={h.id}>{habitBox(h)}<div className="grow"><b>{h.name}</b><small>{h.area}{h.time ? " · " + h.time : ""}</small></div>{actions("habit", h)}</div>)}</div>
          </>}

          {page === "agents" && hub === "health" && <>
            {head("Health", "Health, diet, sleep, medication and skincare.")}
            <div className="actions">{addButton("Health check-in", "checkin")}{addButton("Log meal", "meal")}{addButton("Medication", "med")}{addButton("Skincare note", "skincare")}</div>
            <div className="grid">
              {card("Health check-ins", <HeartPulse />, d.checkins, "checkin", x => `${x.date}: mood ${x.mood || "–"}/5 · energy ${x.energy || "–"}/5 · sleep ${x.sleepHours || "–"}h`)}
              {card("Medication reminders", <Pill />, d.medications, "med", x => `${x.name} · ${x.time} · ${x.instruction || ""}`, x => <button className="secondary" onClick={() => update("medications", x.id, { takenAt: isToday(x.takenAt) ? null : new Date().toISOString(), takenLog: mark(x.takenLog, today(), !isToday(x.takenAt)), createdOn: x.createdOn || today() })}>{isToday(x.takenAt) ? "Taken today" : "Mark taken"}</button>)}
              {card("Meals & nutrition", <Apple />, d.meals, "meal", x => `${x.name} · ${x.calories || "–"} kcal · ${x.date}`)}
              <div className="card"><h3><Moon />Sleep</h3><p className="muted">{d.checkins.find(x => x.sleepHours) ? `Latest: ${d.checkins.find(x => x.sleepHours).sleepHours} hours` : "No sleep records yet"}</p></div>
              {card("Skincare routine", <Activity />, d.journal.filter(x => x.category === "skincare"), "skincare", x => `${x.title} · ${x.note || ""}`)}
            </div>
            <p className="muted">Health insights are based on self-entered data. No diagnosis or medication changes are provided.</p>
          </>}

          {page === "agents" && hub === "personal" && <>
            {head("Finance", "Budget, expenses, income and savings goals.")}
            <div className="actions">{addButton("Add expense", "expense")}{addButton("Add income", "income")}{addButton("Monthly budget", "budget")}{addButton("Savings goal", "goal", { area: "Finance" })}</div>
            <div className="stats">{stat("Income", "₹" + total(d.income.filter(x => x.date?.startsWith(month))), "This month")}{stat("Expenses", "₹" + total(d.expenses.filter(x => x.date?.startsWith(month))), "This month")}{stat("Balance", "₹" + (total(d.income.filter(x => x.date?.startsWith(month))) - total(d.expenses.filter(x => x.date?.startsWith(month)))), "This month")}</div>
            <div className="grid">
              {card("Income", null, d.income, "income", x => `${x.label} · ₹${x.amount} · ${x.date}`)}
              {card("Expenses", null, d.expenses, "expense", x => `${x.label} · ₹${x.amount} · ${x.category || "Uncategorised"} · ${x.date}`)}
              {card("Monthly budgets", null, d.budgets, "budget", x => `${x.category} · ₹${x.amount} · ${x.month || "Every month"}`)}
              {card("Savings goals", null, d.goals.filter(x => x.area === "Finance"), "goal", goalText, progress)}
            </div>
          </>}

          {page === "agents" && hub === "work" && <>
            {head("Study & Career", "Assignments, learning roadmaps and professional goals.")}
            <div className="actions">{addButton("Add assignment", "study")}{addButton("Add career goal", "goal", { area: "Career" })}</div>
            <div className="grid">
              {card("Assignments & learning", <GraduationCap />, d.study, "study", x => `${x.title} · ${x.type} · ${x.due} · ${x.done ? "Done" : "Pending"}`, x => <input type="checkbox" title="Done" checked={!!x.done} onChange={e => update("study", x.id, { done: e.target.checked, completedOn: e.target.checked ? today() : null })} />)}
              {card("Career & skills", <BriefcaseBusiness />, d.goals.filter(x => ["Career", "Study"].includes(x.area)), "goal", goalText, progress)}
            </div>
          </>}

          {page === "agents" && hub === "personal" && <>
            {head("Spiritual Growth", "Bible, prayer and spiritual discipline.")}
            <div className="verse"><small>KJV · PROVERBS 16:3</small><blockquote>“Commit thy works unto the LORD, and thy thoughts shall be established.”</blockquote></div>
            <div className="actions">{addButton("Bible reading", "bible")}{addButton("Prayer note", "prayer")}{addButton("Private journal", "journal")}{addButton("Spiritual goal", "goal", { area: "Spiritual" })}</div>
            <div className="grid">
              {card("Bible reading log", <BookOpen />, d.bibleReadings, "bible", x => `${x.date} · ${x.passage} · ${x.reflection || ""}`)}
              {card("Prayer notes", <BookOpen />, d.prayers, "prayer", x => `${x.title} · ${x.note || ""}`)}
              {card("Private journal", <FileText />, d.journal.filter(x => !["skincare", "relationship"].includes(x.category)), "journal", x => `${x.title} · ${x.note || ""}`)}
              {card("Spiritual goals", <BookOpen />, d.goals.filter(x => x.area === "Spiritual"), "goal", goalText, progress)}
            </div>
            <p className="muted">Encouragement without guilt when a planned habit is missed.</p>
          </>}

          {page === "agents" && hub === "personal" && <>
            {head("Personal Life", "Relationships, mental wellness and digital balance.")}
            <div className="actions">{addButton("Mood check-in", "checkin")}{addButton("Relationship reflection", "relationship")}{addButton("Personal goal", "goal")}{addButton("Digital habit", "habit", { area: "Digital" })}</div>
            <div className="grid">
              {card("Mental wellness", <Smile />, d.checkins, "checkin", x => `${x.date} · mood ${x.mood || "–"}/5 · ${x.note || ""}`)}
              {card("Relationships", <Users />, d.journal.filter(x => x.category === "relationship"), "relationship", x => `${x.title} · ${x.note || ""}`)}
              {card("Digital wellbeing", <Smartphone />, d.habits.filter(x => x.area === "Digital"), "habit", x => x.name, habitBox)}
              {card("Personal goals", <Users />, d.goals.filter(x => ["Personal", "Relationships", "Health", "Digital"].includes(x.area)), "goal", goalText, progress)}
            </div>
          </>}

          {page === "agents" && hub === "intel" && <>
            {head("Research & Documents", "Market analysis, watchlists and document intelligence.")}
            <div className="actions">{addButton("Add watchlist item", "watch")}{addButton("Add document note", "document")}</div>
            <div className="grid">
              {card("Market research", <ChartNoAxesCombined />, d.watchlist, "watch", x => `${x.symbol} · ${x.note || ""}`)}
              {card("Document notes", <Files />, d.documents, "document", x => `${x.name} · ${String(x.notes || "").slice(0, 200)}`)}
            </div>
            <p className="muted">Live market data, trading and full PDF/DOC extraction are not connected in this starter.</p>
          </>}

          {page === "brain" && tab === "reports" && <>
            {head("Reports", "Daily, weekly and monthly progress snapshots.")}
            <div className="grid">
              <Report title="Daily report" rows={[`Tasks completed today: ${done.filter(x => doneOn(x) === today()).length}`, `Tasks open (incl. overdue): ${pending.filter(x => x.due <= today()).length}`, `Check-ins today: ${d.checkins.filter(x => x.date === today()).length}`, `Meals logged today: ${d.meals.filter(x => x.date === today()).length}`]} />
              <Report title="Weekly report" rows={[`Tasks completed: ${done.filter(x => doneOn(x) >= weekStart()).length}`, `Study items completed: ${d.study.filter(x => x.done && (x.completedOn || x.due) >= weekStart()).length}`, `Health check-ins: ${d.checkins.filter(x => x.date >= weekStart() && x.date <= today()).length}`, `Spent: ₹${total(d.expenses.filter(x => x.date >= weekStart() && x.date <= today()))}`]} />
              <Report title="Monthly report" rows={[`Income: ₹${total(d.income.filter(x => x.date?.startsWith(month)))}`, `Expenses: ₹${total(d.expenses.filter(x => x.date?.startsWith(month)))}`, `Tasks completed: ${done.filter(x => doneOn(x)?.startsWith(month)).length}`, `Goals: ${d.goals.length}`]} />
            </div>
            <Phase11to13 d={d} setData={setData} notify={setToast} />
            <h2>Proactive Intelligence · Next 7 Days</h2>
            <div className="card">
              <div className="between"><div><h3>Early warnings & planning signals</h3><p className="muted">{proactive.summary}</p></div><span className="ok">LOCAL ANALYSIS</span></div>
              {proactive.signals.length ? proactive.signals.map(signal => <div className="list-row" key={signal.id}><span className="grow"><b>{signal.title}</b><small>{signal.area} · {signal.detail}</small></span><em className={signal.priority === "high" ? "high" : ""}>{signal.priority}</em></div>) : <p className="muted">No current warning signals. Add task dates, study deadlines and check-ins to improve planning coverage.</p>}
              <h3>Tomorrow's preparation</h3>
              <div className="list-row"><span className="grow">Open tasks</span><b>{proactive.tomorrow.openTasks}</b></div>
              <div className="list-row"><span className="grow">Study deadlines</span><b>{proactive.tomorrow.studyDeadlines}</b></div>
              {proactive.tomorrow.suggestions.length ? proactive.tomorrow.suggestions.map((item, i) => <div className="list-row" key={i}><span className="grow">{item}</span></div>) : <p className="muted">No dated items recorded for tomorrow.</p>}
              <div className="actions" style={{marginTop:12}}>
                <button className="secondary" disabled={busy} onClick={() => send("Prepare a balanced plan for tomorrow using my available tasks, study deadlines, recovery check-ins and priorities. Identify conflicts, explain assumptions and ask before changing anything.", { deep: true })}>Ask Central Brain to prepare tomorrow</button>
                <button className="secondary" disabled={busy} onClick={() => send("Review the next seven days for schedule conflicts, deadline clusters and workload risks. Give me a practical plan without changing my records.", { deep: true })}>Review next 7 days</button>
              </div>
              <p className="muted">{proactive.limitations.join(" ")}</p>
            </div>
            <h2>Personal Intelligence</h2>
            <div className="grid">
              <div className="card"><h3>Progress signals</h3>
                <div className="list-row"><span className="grow">Tasks completed this week</span><b>{intelligence.progress.tasksCompletedThisWeek}</b></div>
                <div className="list-row"><span className="grow">Study items completed this week</span><b>{intelligence.progress.studyItemsCompletedThisWeek}</b></div>
                <div className="list-row"><span className="grow">Goals in progress</span><b>{intelligence.progress.goalsStarted}/{intelligence.progress.openGoals}</b></div>
                <div className="list-row"><span className="grow">Recent logged sleep average</span><b>{intelligence.progress.recentSleepAverageHours === null ? "—" : `${intelligence.progress.recentSleepAverageHours.toFixed(1)} h`}</b></div>
              </div>
              <div className="card"><h3>Adaptive recommendations</h3>
                {intelligence.insights.length ? intelligence.insights.map(x => <div className="list-row" key={x.id}><span className="grow"><b>{x.title}</b><small>{x.detail}</small></span></div>) : <p className="muted">Add a few task, goal and check-in updates to build useful patterns. No assumptions are made when data is missing.</p>}
                {intelligence.nextActions.map(x => <div className="list-row" key={x}><span className="grow">{x}</span></div>)}
              </div>
            </div>
            <h2>Your patterns</h2>
            <div className="card">{patterns.length ? patterns.map(p => <div className="list-row" key={p.title + p.detail}><span className="grow"><b>{p.title}:</b> {p.detail}</span></div>) : <p className="muted">Not enough history yet. Patterns appear after a week or two of logging.</p>}</div>
            <p className="muted">Recommendation feedback: {intelligence.feedback.helpful} helpful · {intelligence.feedback.notHelpful} not helpful. Feedback adjusts recommendation density; it is stored locally and does not train an external model.</p>
          </>}

          {page === "agents" && ["work", "health", "personal"].includes(hub) && <More d={d} setData={setData} show={hub} />}

          {page === "settings" && <>
            {head("Settings & Privacy", "AI modes, permissions, backups and security.")}
            <h2>External integrations · Phase 7</h2>
            <div className="card settings">
              <p className="muted">Google Calendar, Gmail and Google Tasks authentication/connectors are intentionally not included. Life-OS does not request Google sign-in or store Google tokens.</p>
              <div className="between"><b><CloudSun size={15}/> Weather & location</b><button className="secondary" disabled={integrationBusy} onClick={checkWeather}>Check local weather</button></div>
              <p className="muted">Uses device location only after permission and Open-Meteo weather data. Coordinates are used for the request and are not saved.</p>
              {(weatherSummary || d.settings.sky) && <small>{weatherSummary || d.settings.sky} · {d.settings.weatherUpdatedAt ? new Date(d.settings.weatherUpdatedAt).toLocaleString() : "Previously checked"}</small>}
              {integrationStatus && <p className="muted" role="status">{integrationStatus}</p>}
              <p className="muted">Other private account integrations are not enabled. No Google or third-party account authentication is configured.</p>
            </div>
            <h2>Long-term memory · Phase 8</h2>
            <div className="card settings">
              <p className="muted">Memories are encrypted with your local vault. Private memories never enter AI context. Only memories explicitly marked Shareable can be retrieved for online AI, and only when Personal goals sharing is enabled.</p>
              <form className="actions" onSubmit={e => { e.preventDefault(); addMemory(); }}>
                <input placeholder="Add a preference, goal, routine or decision" value={memo} onChange={e => setMemo(e.target.value)} />
                <select value={memoCategory} onChange={e => setMemoCategory(e.target.value as MemoryCategory)}><option value="preference">Preference</option><option value="goal">Goal</option><option value="routine">Routine</option><option value="project">Project</option><option value="decision">Decision</option><option value="other">Other</option></select>
                <select value={memoScope} onChange={e => setMemoScope(e.target.value as MemoryScope)}><option value="private">Private</option><option value="shareable">Shareable with AI</option></select>
                <button className="secondary">Remember</button>
              </form>
              <div className="row"><Search size={14}/><input className="grow" placeholder="Search your memories" value={memorySearch} onChange={e => setMemorySearch(e.target.value)} /></div>
              {searchMemories(d.memory, memorySearch, 100).map(row => <div className="list-row" key={row.id}><span className="grow"><b>{row.category}</b> · {row.text}<small>{row.scope === "private" ? "Private · never sent to AI" : "Shareable · requires Personal sharing permission"}</small></span><button className="icon-btn" title="Edit memory" onClick={() => editMemory(row)}><Pencil size={13}/></button><button className="icon-btn" title="Delete memory" onClick={() => remove("memory", row.id)}><Trash2 size={13}/></button></div>)}
              {!d.memory.length && <p className="muted">No memories saved yet.</p>}
            </div>
            <h2>Adaptive learning · Phase 9</h2>
            <div className="card settings">
              <Setting title="Adaptive recommendations" detail="Use your explicit feedback and records entered in Life-OS to refine recommendation guidance. Analysis stays local; it does not train an external model." value={d.settings.adaptiveEnabled !== false} change={v => settings({ adaptiveEnabled: v })} />
              {d.settings.adaptiveEnabled !== false && buildAdaptiveSummary(d).observations.map((item, index) => <div className="list-row" key={index}>{item}</div>)}
            </div>
            <h2>Online AI & account access</h2>
            <div className="card settings">
              <p className="muted">Account authentication is intentionally disabled in this build. Online AI and private account connectors remain off; the Central Brain, specialist agents, local memory, adaptive analysis and voice features continue to work on-device.</p>
              <Setting title="Online AI mode" detail="Unavailable while account authentication is disabled. No sign-in, sign-up or Google authorization is provided." value={false} change={v => { if (v) setToast("Online AI is disabled because authentication was intentionally removed."); settings({ online: false }); }} />
              {GROUPS.map(([g, title, detail]) => <Setting key={g} title={`Share with AI: ${title}`} detail={detail} value={d.settings.share[g]} change={v => settings({ share: { ...d.settings.share, [g]: v } })} />)}
              <Setting title="Notifications" detail="Task and medication reminders in the Android app." value={d.settings.notifications} change={v => settings({ notifications: v })} />
              <div className="row"><b>Profile name</b><input placeholder="Your name" value={d.settings.name} onChange={e => settings({ name: e.target.value })} /></div>
              <div className="row"><b>Appearance</b><select value={d.settings.theme} onChange={e => settings({ theme: e.target.value })}><option value="dark">Dark</option><option value="light">Light</option></select></div>
              <div className="row">
                <b>Backup & restore</b>
                <button className="secondary" onClick={async () => { try { await backup(d); settings({ lastBackup: today() }); } catch (e) { setToast("Export not completed: " + (e instanceof Error ? e.message : e)); } }}><Download size={14} /> Export JSON</button>
                <label className="secondary">Import JSON <input type="file" onClick={expectAway} accept=".json,application/json" hidden onChange={async e => { const file = e.target.files?.[0]; e.target.value = ""; if (!file || !confirm("Replace all current data with this backup?")) return; try { setData(await restore(file)); setToast("Backup restored."); } catch (x) { setToast(String(x)); } }} /></label>
              </div>
              <div className="row"><b>Clear local data</b><button className="danger" onClick={() => { if (confirm("Delete all LIFE OS data? Export a backup first.")) { clearData(); setData(initial); } }}><Trash2 size={14} /> Clear data</button></div>
            </div>
            <h2>My Style</h2>
            <div className="card settings">
              <div className="fields">
                <p className="muted">These preferences are used to shape plans and recommendations. Sensitive notes such as journal and prayer entries remain excluded from agent context.</p>
                {profileField("about", "About me and my goals")}
                {profileField("tone", "Tone", "text", ["Encouraging", "Gentle", "Direct"])}
                {profileField("length", "Answer length", "text", ["Short", "Medium", "Detailed"])}
                {profileField("language", "Language")}
                {profileField("wake", "I wake at", "time")}
                {profileField("sleep", "I sleep at", "time")}
                {profileField("focus", "My best focus time")}
                {profileField("instructions", "How I like to work")}
                {profileField("goals", "My top 3 goals")}
                {profileField("routine", "My daily routine")}
                {profileField("forget", "What I often forget")}
                {profileField("interests", "My interests")}
                {profileField("food", "Food preferences and allergies")}
                {profileField("skin", "Skin type and concerns")}
              </div>
            </div>
            <h2>Voice & conversational AI · Phase 10</h2>
            <div className="card settings">
              <p className="muted">Voice input uses the device/browser speech-recognition engine when available. It fills the message box only; you must review and press Send. Assistant responses can already be spoken using the Listen buttons. Speech recognition availability depends on Android WebView/browser support and microphone permission.</p>
              <div className="actions"><button className="secondary" onClick={toggleVoice}>{listening ? <MicOff size={14}/> : <Mic size={14}/>} {listening ? "Stop listening" : "Test voice input"}</button></div>
            </div>
            <p className="muted">Data and backups are encrypted with your passphrase. The app locks after a minute in the background.</p>
          </>}
        </section>
      </main>
      {formModal}
      {toast && <div className="toast">{toast}<button onClick={() => setToast("")}>×</button></div>}
    </div>
  );
}

