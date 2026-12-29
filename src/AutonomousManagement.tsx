import { useMemo, useState } from "react";
import { Activity, AlertTriangle, ArrowDownLeft, CheckCircle2, Clock3, LockKeyhole, Play, Plus, RotateCcw, ShieldCheck, XCircle } from "lucide-react";
import type { Data } from "./types";
import { proposeLifeAction, executeLifeAction, undoLifeAction, type LifeAction, type LifeActionLog } from "./autonomy";

type Props = { d: Data; setData: (updater: (current: Data) => Data) => void; notify: (message: string) => void };
const operations = [
  ["task.create", "Create a task"], ["task.complete", "Mark a task complete"], ["study.create", "Create an assignment / study item"], ["study.complete", "Complete a study item"], ["goal.create", "Create a goal"], ["goal.progress", "Update goal progress"],
];
export default function AutonomousManagement({ d, setData, notify }: Props) {
  const [operation, setOperation] = useState("task.create");
  const [title, setTitle] = useState("");
  const [area, setArea] = useState("Personal");
  const [due, setDue] = useState("");
  const [targetId, setTargetId] = useState("");
  const [progress, setProgress] = useState("25");
  const [targetDate, setTargetDate] = useState("");
  const tasks = useMemo(() => d.tasks.filter(x => !x.done), [d.tasks]);
  const studies = useMemo(() => (d.study || []).filter((x: any) => !x.done), [d.study]);
  const goals = useMemo(() => (d.goals || []).filter((x: any) => Number(x.progress || 0) < 100), [d.goals]);
  const needsTarget = operation === "task.complete" || operation === "study.complete" || operation === "goal.progress";
  const targetRows: any[] = operation === "task.complete" ? tasks : operation === "study.complete" ? studies : goals;
  const selected = targetRows.find(x => x.id === targetId);
  const prepare = () => {
    if (needsTarget && !selected) return notify("Select the item this action should affect.");
    if (!needsTarget && !title.trim()) return notify("Enter a title first.");
    const payload: Record<string, any> = needsTarget
      ? { id: targetId, title: selected?.title || selected?.name || "Tracked item", progress: Number(progress) }
      : { title: title.trim(), area, due: due || undefined, target: targetDate || undefined, type: "Assignment", priority: "normal", time: "09:00" };
    const action = proposeLifeAction(operation, payload);
    setData(current => ({ ...current, actionRequests: [action, ...(current.actionRequests || [])].slice(0, 200) }));
    setTitle(""); setTargetId(""); notify(action.level === "prohibited" ? "This request was blocked by the safety policy." : "Action prepared. Review its permission level before execution.");
  };
  const run = (action: LifeAction, approved: boolean) => {
    try {
      setData(current => executeLifeAction(current, action, approved));
      notify("Action executed and recorded in the action history.");
    } catch (e) { notify(e instanceof Error ? e.message : "Action could not be executed."); }
  };
  const reject = (action: LifeAction) => setData(current => ({ ...current, actionRequests: current.actionRequests.map((x: LifeAction) => x.id === action.id ? { ...x, status: "rejected" } : x) }));
  const undo = (log: LifeActionLog) => {
    if (!confirm(`Undo “${log.title}”? This restores the previous local record where possible.`)) return;
    try { setData(current => undoLifeAction(current, log.id)); notify("Action undone; the previous record was restored."); }
    catch (e) { notify(e instanceof Error ? e.message : "Undo failed."); }
  };
  const pending = (d.actionRequests || []).filter((x: LifeAction) => x.status === "pending" || x.status === "blocked");
  const history = (d.actionHistory || []) as LifeActionLog[];
  const completedToday = history.filter(x => x.createdAt?.slice(0, 10) === new Date().toISOString().slice(0, 10) && !x.undoneAt).length;
  const levelLabel = (level: string) => level === "autonomous" ? "Autonomous · low risk" : level === "restricted" ? "Restricted · approval required" : "Prohibited · blocked";
  return <div className="autonomy-workspace">
    <div className="stats"><div className="card stat"><small>Open tasks</small><b>{tasks.length}</b><span>Tracked commitments</span></div><div className="card stat"><small>Study activities</small><b>{studies.length}</b><span>Not yet completed</span></div><div className="card stat"><small>Active goals</small><b>{goals.length}</b><span>Progress tracked</span></div><div className="card stat"><small>Actions today</small><b>{completedToday}</b><span>Executed locally</span></div></div>
    <div className="card">
      <div className="between"><h2><Activity size={18}/> Action preparation</h2><span className="state-pill good">Permission checked</span></div>
      <p className="muted">Choose a supported operation. Life-OS classifies it before execution. Autonomous operations are limited to low-risk, reversible local changes; important changes require approval.</p>
      <div className="fields">
        <label>Action<select value={operation} onChange={e => { setOperation(e.target.value); setTargetId(""); }} >{operations.map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        {needsTarget ? <label>Choose record<select value={targetId} onChange={e => setTargetId(e.target.value)}><option value="">Select…</option>{targetRows.map(x => <option key={x.id} value={x.id}>{x.title || x.name} {x.due ? `· ${x.due}` : ""}</option>)}</select></label> : <>
          <label>Title<input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Revise biology chapter 4" /></label>
          <label>Area<select value={area} onChange={e => setArea(e.target.value)}>{["Personal","Study","Career","Health","Spiritual","Relationships"].map(x => <option key={x}>{x}</option>)}</select></label>
          {(operation === "task.create" || operation === "study.create") && <label>Due date<input type="date" value={due} onChange={e => setDue(e.target.value)} /></label>}
          {operation === "goal.create" && <label>Target date<input type="date" value={targetDate} onChange={e => setTargetDate(e.target.value)} /></label>}
        </>}
        {operation === "goal.progress" && <label>New progress: {progress}%<input type="range" min="0" max="100" step="5" value={progress} onChange={e => setProgress(e.target.value)} /></label>}
      </div>
      <button className="primary" onClick={prepare}><Plus size={15}/> Prepare action</button>
    </div>
    <div className="card">
      <div className="between"><h2><ShieldCheck size={18}/> Pending actions</h2><span className="muted">{pending.length} awaiting review</span></div>
      {!pending.length && <p className="muted">No pending actions. Prepared actions will appear here with their permission level.</p>}
      {pending.map((action: LifeAction) => <div className="action-proposal" key={action.id}>
        <div className="between"><b>{action.title}</b><span className={`state-pill ${action.level === "autonomous" ? "good" : action.level === "prohibited" ? "bad" : "warn"}`}>{levelLabel(action.level)}</span></div>
        <p className="muted">{operations.find(x => x[0] === action.operation)?.[1] || action.operation} · {action.description}</p>
        {action.level === "autonomous" && <button className="primary" onClick={() => run(action, false)}><Play size={14}/> Execute</button>}
        {action.level === "restricted" && <div className="actions"><button className="primary" onClick={() => run(action, true)}><CheckCircle2 size={14}/> Approve & execute</button><button className="secondary" onClick={() => reject(action)}><XCircle size={14}/> Reject</button></div>}
        {action.level === "prohibited" && <div className="muted"><LockKeyhole size={14}/> Blocked. No record was changed.</div>}
      </div>)}
    </div>
    <div className="card">
      <div className="between"><h2><Clock3 size={18}/> Action history & recovery</h2><span className="muted">{history.length} recorded</span></div>
      {!history.length && <p className="muted">Every executed action will be recorded here.</p>}
      {history.slice(0, 30).map(log => <div className="row" key={log.id}><span className="grow"><b>{log.title}</b><small>{operations.find(x => x[0] === log.operation)?.[1] || log.operation} · {new Date(log.createdAt).toLocaleString()}</small>{log.undoneAt && <small>Undone · {new Date(log.undoneAt).toLocaleString()}</small>}</span>{!log.undoneAt && <button className="secondary" onClick={() => undo(log)}><RotateCcw size={13}/> Undo</button>}</div>)}
    </div>
    <div className="card safety-note"><div className="between"><b><AlertTriangle size={17}/> Safety boundaries</b><LockKeyhole size={17}/></div><ul><li>Local task creation is the only autonomous action in this first release.</li><li>Completing tasks, study records, creating goals and changing goal progress require your approval.</li><li>Payments, medication changes, trades and destructive external actions are blocked.</li><li>No social, banking, health-provider or messaging account is modified by this module.</li><li>Actions are stored in your encrypted local Life-OS vault; undo is available where a previous state is recorded.</li></ul></div>
  </div>;
}
