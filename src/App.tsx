import { useEffect, useState } from "react";
import { BrainCircuit, Bot, CalendarDays, HeartPulse, Wallet, GraduationCap, BookOpen, Users, Files, ChartNoAxesCombined, Settings, Plus, Play, Send, Download, Trash2, Pencil, Apple, Pill, Moon, Smile, BriefcaseBusiness, Smartphone, FileText, X, Bell, BellOff, Activity } from "lucide-react";
import { AGENTS, NAV, initial } from "./data";
import { load, save, backup, restore, clearData } from "./storage";
import { runAll, brainReply, byPriority } from "./agents/engine";
import { askOnline, sharedGroups, GROUPS } from "./agents/online";
import { buildPatterns } from "./patterns";
import { authClient } from "./auth";
import { isToday, thisMonth, today, weekStart } from "./dates";
import { toggleTask } from "./tasks";
import { syncReminders } from "./reminders";
import Coach from "./Coach";
import More from "./More";
import type { Data, AgentId, Task, Action, Profile } from "./types";

const icons: any = { more: Wallet, today: Activity, home: CalendarDays, brain: BrainCircuit, agents: Bot, day: CalendarDays, health: HeartPulse, finance: Wallet, study: GraduationCap, spiritual: BookOpen, personal: Users, research: Files, reports: ChartNoAxesCombined, settings: Settings };
const uid = () => crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const total = (rows: any[]) => rows.reduce((s, x) => s + Number(x.amount || 0), 0);
const mark = (log: string[] | undefined, date: string, on: boolean) => [...(log || []).filter(x => x !== date), ...(on ? [date] : [])].slice(-90);

type Kind = "task" | "expense" | "income" | "budget" | "bible" | "study" | "goal" | "checkin" | "meal" | "med" | "prayer" | "journal" | "skincare" | "relationship" | "habit" | "document" | "watch";
type ListKey = "tasks" | "expenses" | "income" | "budgets" | "bibleReadings" | "study" | "goals" | "checkins" | "meals" | "medications" | "prayers" | "journal" | "habits" | "documents" | "watchlist" | "memory";
type FieldDef = { k: string; label: string; type?: string; options?: string[]; required?: boolean };

const AREAS = ["Personal", "Study", "Career", "Health", "Finance", "Spiritual", "Relationships", "Digital"];
const note = (label: string): FieldDef[] => [{ k: "title", label: "Title", required: true }, { k: "note", label }, { k: "date", label: "Date", type: "date" }];

const FORMS: Record<Kind, { list: ListKey; name: string; fields: FieldDef[] }> = {
  task: { list: "tasks", name: "task", fields: [{ k: "title", label: "Task title", required: true }, { k: "area", label: "Area", options: AREAS }, { k: "due", label: "Due date", type: "date", required: true }, { k: "time", label: "Time", type: "time", required: true }, { k: "priority", label: "Priority", options: ["normal", "low", "high", "urgent"] }, { k: "repeat", label: "Repeat", options: ["None", "Daily", "Weekly"] }, { k: "remind", label: "Remind me", type: "checkbox" }] },
  expense: { list: "expenses", name: "expense", fields: [{ k: "label", label: "Description", required: true }, { k: "amount", label: "Amount ₹", type: "number", required: true }, { k: "date", label: "Date", type: "date" }, { k: "category", label: "Category" }] },
  income: { list: "income", name: "income", fields: [{ k: "label", label: "Description", required: true }, { k: "amount", label: "Amount ₹", type: "number", required: true }, { k: "date", label: "Date", type: "date" }] },
  budget: { list: "budgets", name: "monthly budget", fields: [{ k: "category", label: "Budget category", required: true }, { k: "amount", label: "Monthly limit ₹", type: "number", required: true }, { k: "month", label: "Month", type: "month" }] },
  bible: { list: "bibleReadings", name: "Bible reading", fields: [{ k: "passage", label: "Passage (e.g. John 3:16-21)", required: true }, { k: "date", label: "Reading date", type: "date" }, { k: "reflection", label: "Reflection / notes" }] },
  study: { list: "study", name: "study item", fields: [{ k: "title", label: "Assignment / subject", required: true }, { k: "type", label: "Type", options: ["Assignment", "Exam", "Revision", "Course"] }, { k: "due", label: "Due date", type: "date" }] },
  goal: { list: "goals", name: "goal", fields: [{ k: "title", label: "Goal", required: true }, { k: "area", label: "Area", options: AREAS }, { k: "target", label: "Target date", type: "date" }] },
  checkin: { list: "checkins", name: "check-in", fields: [{ k: "date", label: "Date", type: "date" }, { k: "mood", label: "Mood", options: ["", "1", "2", "3", "4", "5"] }, { k: "sleepHours", label: "Sleep hours", type: "number" }, { k: "energy", label: "Energy", options: ["", "1", "2", "3", "4", "5"] }, { k: "note", label: "Notes" }] },
  meal: { list: "meals", name: "meal", fields: [{ k: "name", label: "Meal", required: true }, { k: "calories", label: "Estimated calories", type: "number" }, { k: "date", label: "Date", type: "date" }] },
  med: { list: "medications", name: "medication", fields: [{ k: "name", label: "Medicine name", required: true }, { k: "instruction", label: "Prescription instruction" }, { k: "time", label: "Reminder time", type: "time", required: true }] },
  prayer: { list: "prayers", name: "prayer note", fields: note("Note") },
  journal: { list: "journal", name: "journal entry", fields: note("Note") },
  skincare: { list: "journal", name: "skincare note", fields: note("Product / reaction / notes") },
  relationship: { list: "journal", name: "relationship reflection", fields: note("Note") },
  habit: { list: "habits", name: "habit", fields: [{ k: "name", label: "Habit name", required: true }, { k: "area", label: "Area", options: AREAS }, { k: "time", label: "Preferred time", type: "time" }] },
  document: { list: "documents", name: "document note", fields: [{ k: "name", label: "Document title", required: true }, { k: "notes", label: "Summary / action items" }] },
  watch: { list: "watchlist", name: "watchlist item", fields: [{ k: "symbol", label: "Ticker / research topic", required: true }, { k: "note", label: "Research notes" }] },
};

const defaults = (kind: Kind): any => {
  const base: any = { date: today() };
  if (kind === "task") return { ...base, due: today(), time: "09:00", priority: "normal", area: "Personal", repeat: "None", remind: true };
  if (kind === "study") return { ...base, due: today(), type: "Assignment" };
  if (kind === "med") return { ...base, time: "09:00" };
  if (kind === "budget") return { ...base, month: thisMonth() };
  if (kind === "goal" || kind === "habit") return { ...base, area: "Personal" };
  return base;
};

export default function App() {
  const [d, setData] = useState<Data>(load);
  const [page, setPage] = useState("home");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [authToken, setAuthToken] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authStatus, setAuthStatus] = useState("");
  const [toast, setToast] = useState("");
  const [filter, setFilter] = useState("All");
  const [modal, setModal] = useState<Kind | "">("");
  const [form, setForm] = useState<any>({});
  const [day, setDay] = useState(today);
  const [wake, setWake] = useState(0);
  const [memo, setMemo] = useState("");

  useEffect(() => save(d), [d]);
  useEffect(() => {
    if (!authClient) return;
    authClient.auth.getSession().then(({ data }) => setAuthToken(data.session?.access_token || ""));
    const { data: { subscription } } = authClient.auth.onAuthStateChange((_event, session) => setAuthToken(session?.access_token || ""));
    return () => subscription.unsubscribe();
  }, []);
  useEffect(() => {
    // Refresh dates and reminders when the app comes back to the front, and after midnight.
    const onShow = () => { if (document.visibilityState === "visible") { setDay(today()); setWake(n => n + 1); } };
    document.addEventListener("visibilitychange", onShow);
    const timer = setInterval(() => setDay(today()), 60000);
    return () => { document.removeEventListener("visibilitychange", onShow); clearInterval(timer); };
  }, []);
  useEffect(() => {
    syncReminders(d).then(problem => { if (problem) setToast(problem); });
  }, [d.tasks, d.medications, d.settings.notifications, day, wake]);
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
    const shared = d.settings.online ? sharedGroups(d, options.agent) : undefined;
    let sentOnline = false;
    setData(a => ({ ...a, chats: [...a.chats, { id: uid(), role: "user", content: msg, shared }].slice(-200) }));
    if (!preset) setQ("");
    setPage("brain");
    setBusy(true);
    let reply = "";
    let suggestions: Action[] = [];
    try {
      if (d.settings.online) {
        const answer = await askOnline(d, authToken, msg, options);
        reply = answer.text;
        suggestions = answer.actions;
        sentOnline = true;
      } else reply = brainReply(msg, d);
    } catch (e) {
      reply = `Online AI unavailable (${e instanceof Error ? e.message : e}). Offline answer:\n\n${brainReply(msg, d)}`;
    }
    const agentName = AGENTS.find(a => a.id === options.agent)?.name;
    setData(a => ({ ...a, chats: [...a.chats, { id: uid(), role: "assistant", content: reply, agent: agentName, actions: suggestions, shared: sentOnline ? shared : undefined }].slice(-200) }));
    setBusy(false);
  };

  // Nothing the AI suggests is saved until it is approved here.
  const decide = (chatId: string, action: Action, approve: boolean) => setData(a => {
    const chat = a.chats.find(c => c.id === chatId);
    if (chat?.actions?.find((x: Action) => x.id === action.id)?.status !== undefined) return a;
    const chats = a.chats.map(c => c.id === chatId ? { ...c, actions: c.actions.map((x: Action) => x.id === action.id ? { ...x, status: approve ? "added" : "skipped" } : x) } : c);
    if (!approve) return { ...a, chats };
    if (action.type === "memory") return { ...a, chats, memory: [{ id: uid(), text: action.text }, ...a.memory] };
    const { title, due, time, priority, repeat } = action;
    return { ...a, chats, tasks: [{ id: uid(), title, due, time, priority, repeat, area: "Personal", done: false, remind: true }, ...a.tasks] };
  });

  const profileField = (k: keyof Profile, label: string, type = "text", options?: string[]) => (
    <label>{label}
      {options
        ? <select value={d.settings.profile[k]} onChange={e => settings({ profile: { ...d.settings.profile, [k]: e.target.value } })}>{options.map(o => <option key={o} value={o}>{o}</option>)}</select>
        : <input type={type} value={d.settings.profile[k]} onChange={e => settings({ profile: { ...d.settings.profile, [k]: e.target.value.slice(0, 500) } })} />}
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
              <input type="file" accept=".txt,.md,.csv,text/plain,text/markdown,text/csv" onChange={async e => {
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
          {page === "home" && <>
            {head(`Good ${new Date().getHours() < 12 ? "morning" : new Date().getHours() < 18 ? "afternoon" : "evening"}${d.settings.name ? ", " + d.settings.name : ""}.`, "Your life, connected. Review priorities and progress in one place.")}
            <div className="hero"><small>YOUR PERSONAL COORDINATOR</small><h2>One brain. Sixteen specialists.</h2><p>Plan your day, support your wellbeing and coordinate goals — while you stay in control.</p><button onClick={() => setPage("brain")}>Talk to Central Brain →</button></div>
            <div className="stats">{stat("Open tasks", pending.length, `${done.length} completed`)}{stat("Study items", d.study.filter(x => !x.done).length, "Pending")}{stat("Monthly expenses", "₹" + total(d.expenses.filter(x => x.date?.startsWith(month))), "Recorded")}{stat("AI agents", "16", `${d.runs.length} recent runs`)}</div>
            <div className="between"><h2>Today's priorities</h2>{addButton("Add task", "task")}</div>
            <div className="card">{sorted.filter(t => !t.done && t.due <= today()).map(taskRow)}{!pending.some(t => t.due <= today()) && <p className="muted">Nothing due today.</p>}</div>
            <div className="between"><h2>Agent intelligence</h2><button className="link" onClick={() => setPage("agents")}>View all →</button></div>
            <div className="grid">{AGENTS.slice(0, 4).map(a => <div className="card" key={a.id}><b>{a.name}</b><small>{a.area}</small><p>{a.description}</p><button className="secondary" onClick={() => run([a.id])}>Run agent</button></div>)}</div>
          </>}

          {page === "today" && <Coach d={d} setData={setData} />}

          {page === "more" && <More d={d} setData={setData} />}

          {page === "brain" && <>
            {head("AI Central Brain", "Main conversation and coordinated recommendations.")}
            <div className="brain card">
              <div className="between"><b><BrainCircuit /> Central Brain</b><span>{d.settings.online ? "Online AI" : "Offline rules"}</span></div>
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
                    {(m.actions || []).map((a: Action) => (
                      <div className="suggestion" key={a.id}>
                        <span>{a.type === "task" ? `Task: ${a.title} · ${a.due} ${a.time}${a.repeat !== "None" ? " · " + a.repeat : ""}` : `Remember: ${a.text}`}</span>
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
              <form onSubmit={e => { e.preventDefault(); send(); }}><input value={q} onChange={e => setQ(e.target.value)} placeholder="Ask your Central Brain…" /><button className="primary"><Send size={16} /></button></form>
              <small className="muted">AI can be wrong. Check important advice. Nothing is saved without your approval.</small>
            </div>
            <div className="between"><h2>Coordinated recommendations</h2><button className="primary" onClick={() => run()}>Run all agents</button></div>
            <Findings findings={d.findings.slice(0, 10)} />
          </>}

          {page === "agents" && <>
            {head("AI Agents", "All 16 specialised agents, individual activity and findings.")}
            <div className="between"><div className="filters">{["All", "Productivity", "Health", "Wellness", "Finance", "Learning", "Personal", "Research", "System"].map(x => <button key={x} className={filter === x ? "chosen" : ""} onClick={() => setFilter(x)}>{x}</button>)}</div><button className="primary" onClick={() => run()}><Play size={14} /> Run all</button></div>
            <div className="grid">{AGENTS.filter(a => filter === "All" || a.area === filter).map(a => <div className="card" key={a.id}><div className="between"><span className="agent-icon"><Bot /></span><small>{d.runs.filter(r => r.agentId === a.id).length} runs</small></div><small>{a.area}</small><h3>{a.name}</h3><p>{a.description}</p><div className="actions"><button className="secondary" onClick={() => run([a.id])}>Run agent</button>{d.settings.online && <button className="primary" disabled={busy} onClick={() => send(`As my ${a.name} agent, review my records and give your top advice.`, { agent: a.id })}>Ask AI</button>}</div></div>)}</div>
            <h2>Agent activity</h2>
            <div className="card">{d.runs.slice(0, 30).map(r => <div className="row" key={r.id}><Bot /><div className="grow"><b>{AGENTS.find(a => a.id === r.agentId)?.name}</b><small>{r.summary} · {new Date(r.createdAt).toLocaleString()}</small></div><span className="ok">Completed</span></div>)}</div>
            <h2>Findings</h2>
            <Findings findings={d.findings} />
          </>}

          {page === "day" && <>
            {head("My Day", "Timetable, tasks, routines and reminders.")}
            <div className="actions">{addButton("Add task", "task")}<button className="secondary" onClick={() => setPage("settings")}><Bell size={14} /> Reminder settings</button></div>
            <div className="stats">{stat("Open", pending.length, "Tasks")}{stat("Completed", done.length, "Tasks")}{stat("Due today", pending.filter(t => t.due === today()).length, "Tasks")}</div>
            <div className="card">{sorted.map(taskRow)}</div>
            <h2>Daily routines & habits</h2>
            {addButton("Add habit", "habit")}
            <div className="card">{d.habits.map(h => <div className="row" key={h.id}>{habitBox(h)}<div className="grow"><b>{h.name}</b><small>{h.area}{h.time ? " · " + h.time : ""}</small></div>{actions("habit", h)}</div>)}</div>
          </>}

          {page === "health" && <>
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

          {page === "finance" && <>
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

          {page === "study" && <>
            {head("Study & Career", "Assignments, learning roadmaps and professional goals.")}
            <div className="actions">{addButton("Add assignment", "study")}{addButton("Add career goal", "goal", { area: "Career" })}</div>
            <div className="grid">
              {card("Assignments & learning", <GraduationCap />, d.study, "study", x => `${x.title} · ${x.type} · ${x.due} · ${x.done ? "Done" : "Pending"}`, x => <input type="checkbox" title="Done" checked={!!x.done} onChange={e => update("study", x.id, { done: e.target.checked, completedOn: e.target.checked ? today() : null })} />)}
              {card("Career & skills", <BriefcaseBusiness />, d.goals.filter(x => ["Career", "Study"].includes(x.area)), "goal", goalText, progress)}
            </div>
          </>}

          {page === "spiritual" && <>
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

          {page === "personal" && <>
            {head("Personal Life", "Relationships, mental wellness and digital balance.")}
            <div className="actions">{addButton("Mood check-in", "checkin")}{addButton("Relationship reflection", "relationship")}{addButton("Personal goal", "goal")}{addButton("Digital habit", "habit", { area: "Digital" })}</div>
            <div className="grid">
              {card("Mental wellness", <Smile />, d.checkins, "checkin", x => `${x.date} · mood ${x.mood || "–"}/5 · ${x.note || ""}`)}
              {card("Relationships", <Users />, d.journal.filter(x => x.category === "relationship"), "relationship", x => `${x.title} · ${x.note || ""}`)}
              {card("Digital wellbeing", <Smartphone />, d.habits.filter(x => x.area === "Digital"), "habit", x => x.name, habitBox)}
              {card("Personal goals", <Users />, d.goals.filter(x => ["Personal", "Relationships", "Health", "Digital"].includes(x.area)), "goal", goalText, progress)}
            </div>
          </>}

          {page === "research" && <>
            {head("Research & Documents", "Market analysis, watchlists and document intelligence.")}
            <div className="actions">{addButton("Add watchlist item", "watch")}{addButton("Add document note", "document")}</div>
            <div className="grid">
              {card("Market research", <ChartNoAxesCombined />, d.watchlist, "watch", x => `${x.symbol} · ${x.note || ""}`)}
              {card("Document notes", <Files />, d.documents, "document", x => `${x.name} · ${String(x.notes || "").slice(0, 200)}`)}
            </div>
            <p className="muted">Live market data, trading and full PDF/DOC extraction are not connected in this starter.</p>
          </>}

          {page === "reports" && <>
            {head("Reports", "Daily, weekly and monthly progress snapshots.")}
            <div className="grid">
              <Report title="Daily report" rows={[`Tasks completed today: ${done.filter(x => doneOn(x) === today()).length}`, `Tasks open (incl. overdue): ${pending.filter(x => x.due <= today()).length}`, `Check-ins today: ${d.checkins.filter(x => x.date === today()).length}`, `Meals logged today: ${d.meals.filter(x => x.date === today()).length}`]} />
              <Report title="Weekly report" rows={[`Tasks completed: ${done.filter(x => doneOn(x) >= weekStart()).length}`, `Study items completed: ${d.study.filter(x => x.done && (x.completedOn || x.due) >= weekStart()).length}`, `Health check-ins: ${d.checkins.filter(x => x.date >= weekStart() && x.date <= today()).length}`, `Spent: ₹${total(d.expenses.filter(x => x.date >= weekStart() && x.date <= today()))}`]} />
              <Report title="Monthly report" rows={[`Income: ₹${total(d.income.filter(x => x.date?.startsWith(month)))}`, `Expenses: ₹${total(d.expenses.filter(x => x.date?.startsWith(month)))}`, `Tasks completed: ${done.filter(x => doneOn(x)?.startsWith(month)).length}`, `Goals: ${d.goals.length}`]} />
            </div>
            <h2>Your patterns</h2>
            <div className="card">{patterns.length ? patterns.map(p => <div className="list-row" key={p.title + p.detail}><span className="grow"><b>{p.title}:</b> {p.detail}</span></div>) : <p className="muted">Not enough history yet. Patterns appear after a week or two of logging.</p>}</div>
            <h2>Agent insights</h2>
            <Findings findings={d.findings} />
          </>}

          {page === "settings" && <>
            {head("Settings & Privacy", "AI modes, permissions, backups and security.")}
            <div className="card settings">
              <Setting title="Online AI mode" detail="Sends your message, recent chat, My Style and saved memories to your AI provider, plus only the data you switch on below. Journal, prayer and relationship notes are never attached." value={d.settings.online} change={v => { if (v && !authToken) { setToast("Sign in first to enable online AI."); return; } settings({ online: v }); }} />
              <div className="auth-panel">
                <b>Account for Online AI</b>
                <small>{authClient ? (authToken ? "Signed in" : "Sign in to enable online AI.") : "Sign-in is off: this build has no Supabase settings."}</small>
                <input type="email" autoComplete="email" placeholder="Email address" value={authEmail} onChange={e => setAuthEmail(e.target.value)} />
                <input type="password" autoComplete="current-password" placeholder="Password" value={authPassword} onChange={e => setAuthPassword(e.target.value)} />
                <div className="actions">
                  <button className="secondary" disabled={!authClient} onClick={async () => { const { error } = await authClient!.auth.signInWithPassword({ email: authEmail, password: authPassword }); setAuthStatus(error ? error.message : "Signed in."); }}>Sign in</button>
                  <button className="secondary" disabled={!authClient} onClick={async () => { const { error } = await authClient!.auth.signUp({ email: authEmail, password: authPassword }); setAuthStatus(error ? error.message : "Sign-up sent. Check your email if confirmation is on."); }}>Create account</button>
                  <button className="secondary" disabled={!authClient || !authToken} onClick={async () => { await authClient!.auth.signOut(); settings({ online: false }); setAuthStatus("Signed out."); }}>Sign out</button>
                </div>
                {authStatus && <small>{authStatus}</small>}
              </div>
              {GROUPS.map(([g, title, detail]) => <Setting key={g} title={`Share with AI: ${title}`} detail={detail} value={d.settings.share[g]} change={v => settings({ share: { ...d.settings.share, [g]: v } })} />)}
              <Setting title="Notifications" detail="Task and medication reminders in the Android app." value={d.settings.notifications} change={v => settings({ notifications: v })} />
              <div className="row"><b>Profile name</b><input placeholder="Your name" value={d.settings.name} onChange={e => settings({ name: e.target.value })} /></div>
              <div className="row"><b>Appearance</b><select value={d.settings.theme} onChange={e => settings({ theme: e.target.value })}><option value="dark">Dark</option><option value="light">Light</option></select></div>
              <div className="row">
                <b>Backup & restore</b>
                <button className="secondary" onClick={async () => { try { await backup(d); settings({ lastBackup: today() }); } catch (e) { setToast("Export not completed: " + (e instanceof Error ? e.message : e)); } }}><Download size={14} /> Export JSON</button>
                <label className="secondary">Import JSON <input type="file" accept=".json,application/json" hidden onChange={async e => { const file = e.target.files?.[0]; e.target.value = ""; if (!file || !confirm("Replace all current data with this backup?")) return; try { setData(await restore(file)); setToast("Backup restored."); } catch (x) { setToast(String(x)); } }} /></label>
              </div>
              <div className="row"><b>Clear local data</b><button className="danger" onClick={() => { if (confirm("Delete all LIFE OS data? Export a backup first.")) { clearData(); setData(initial); } }}><Trash2 size={14} /> Clear data</button></div>
            </div>
            <h2>My Style</h2>
            <div className="card settings">
              <div className="fields">
                {profileField("about", "About me and my goals")}
                {profileField("tone", "Tone", "text", ["Encouraging", "Gentle", "Direct"])}
                {profileField("length", "Answer length", "text", ["Short", "Medium", "Detailed"])}
                {profileField("language", "Language")}
                {profileField("wake", "I wake at", "time")}
                {profileField("sleep", "I sleep at", "time")}
                {profileField("focus", "My best focus time")}
                {profileField("instructions", "How I like to work")}
              </div>
            </div>
            <h2>What the AI remembers</h2>
            <div className="card settings">
              <form className="actions" onSubmit={e => { e.preventDefault(); if (memo.trim()) { patch({ memory: [{ id: uid(), text: memo.trim().slice(0, 200) }, ...d.memory] }); setMemo(""); } }}>
                <input placeholder="e.g. No study after 10 pm" value={memo} onChange={e => setMemo(e.target.value)} />
                <button className="secondary">Remember</button>
              </form>
              {d.memory.map(m => <div className="list-row" key={m.id}><span className="grow">{m.text}</span><button className="icon-btn" title="Forget" onClick={() => remove("memory", m.id)}><Trash2 size={13} /></button></div>)}
              {!d.memory.length && <p className="muted">Nothing yet.</p>}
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

function Report({ title, rows }: { title: string; rows: string[] }) {
  return <div className="card"><h3>{title}</h3>{rows.map(x => <div className="list-row" key={x}>{x}</div>)}</div>;
}
function Findings({ findings }: { findings: any[] }) {
  return <div className="grid">{findings.map(f => <div className="card" key={f.id}><small>{AGENTS.find(a => a.id === f.agentId)?.name} · {f.priority}</small><h3>{f.title}</h3><p>{f.detail}</p></div>)}{!findings.length && <p className="muted">No findings. Run agents to review your records.</p>}</div>;
}
function Setting({ title, detail, value, change }: { title: string; detail: string; value: boolean; change: (v: boolean) => void }) {
  return <div className="setting"><div><b>{title}</b><small>{detail}</small></div><input type="checkbox" checked={value} onChange={e => change(e.target.checked)} /></div>;
}
