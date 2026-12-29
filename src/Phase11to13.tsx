import { useMemo, useState } from "react";
import { Activity, CalendarClock, CheckCircle2, Download, HeartPulse, ListChecks, Plus, Sparkles } from "lucide-react";
import type { Data, Priority } from "./types";
import { uid } from "./util";
import { today } from "./dates";
import { detectTaskConflicts, goalToSubtasks, parseTaskRequest, rescheduleOverdue } from "./automation";
import { buildHealthSummary, addMedicationTaken } from "./health";
import { analyticsCsv, buildAnalytics, type Period } from "./analytics";

type Props = { d: Data; setData: (updater: (current: Data) => Data) => void; notify: (message: string) => void };
const downloadText = (name: string, content: string, type: string) => {
  const url = URL.createObjectURL(new Blob([content], {type})); const a = document.createElement("a"); a.href=url; a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
};

export default function Phase11to13({ d, setData, notify }: Props) {
  const [request,setRequest] = useState("");
  const [notesInput,setNotesInput] = useState("");
  const [goal,setGoal] = useState("");
  const [goalArea,setGoalArea] = useState("Personal");
  const [period,setPeriod] = useState<Period>("weekly");
  const [activity,setActivity] = useState({name:"Walk",minutes:"20",date:today(),notes:""});
  const [sleep,setSleep] = useState({hours:"",date:today(),quality:""});
  const [water,setWater] = useState("1");
  const [ruleName,setRuleName] = useState("Review overdue tasks");
  const [ruleType,setRuleType] = useState("overdue");
  const [pending,setPending] = useState<any[]>([]);
  const analytics = useMemo(()=>buildAnalytics(d,period),[d,period]);
  const health = useMemo(()=>buildHealthSummary(d),[d]);

  const prepareTask = () => {
    const parsed = parseTaskRequest(request);
    if (!parsed.length) return notify("Enter a task description first.");
    const conflicts = detectTaskConflicts(d.tasks,parsed[0]);
    setPending([{...parsed[0],id:uid(),conflicts}]);
  };
  const addPrepared = (item:any, force=false) => {
    if (item.conflicts.length && !force) return notify("Review the duplicate or time conflict before adding this task.");
    setData(a=>({...a,tasks:[{...item,id:item.id,done:false,remind:true},...a.tasks]}));
    setPending(x=>x.filter(p=>p.id!==item.id)); setRequest(""); notify("Task added to My Day.");
  };
  const tasksFromNotes = () => {
    const lines = notesInput.split(/\n|[•;]/).map(x=>x.trim()).filter(x=>x.length>3 && /\b(need to|must|should|finish|complete|submit|call|prepare|review|buy|send|schedule|remember|task)\b/i.test(x));
    const parsed = lines.flatMap(line=>parseTaskRequest(line));
    if (!parsed.length) return notify("No clear action items found. Add lines that describe actions.");
    setPending(parsed.map(x=>({...x,id:uid(),conflicts:detectTaskConflicts(d.tasks,x)})));
    setNotesInput("");
  };
  const makeSubtasks = () => {
    if (!goal.trim()) return notify("Enter a goal first.");
    const steps = goalToSubtasks(goal,goalArea);
    setPending(steps.map(x=>({...x,id:uid(),conflicts:detectTaskConflicts(d.tasks,x)})));
    setGoal("");
  };
  const addAllPending = () => {
    const conflicts = pending.filter(x=>x.conflicts.length);
    if (conflicts.length) return notify("Resolve the flagged conflicts individually before adding the remaining tasks.");
    setData(a=>({...a,tasks:[...pending.map(({conflicts:_,...x})=>({...x,done:false,remind:true})),...a.tasks]})); setPending([]); notify("Approved tasks added.");
  };
  const addRule = () => {
    if (!ruleName.trim()) return;
    setData(a=>({...a,automationRules:[{id:uid(),name:ruleName.trim(),trigger:ruleType,enabled:true,createdAt:new Date().toISOString(),requiresApproval:true},...(a.automationRules||[])]}));
    setRuleName(""); notify("Approval-gated automation rule created.");
  };
  const runRules = () => {
    const overdue = d.tasks.filter(t=>!t.done && t.due<today());
    if (!overdue.length) return notify("No overdue tasks need review.");
    const events = overdue.map(t=>({id:uid(),taskId:t.id,ruleId:"manual-review",status:"pending-approval",createdAt:new Date().toISOString(),message:`Reschedule overdue task: ${t.title}`}));
    setData(a=>({...a,automationHistory:[...events,...(a.automationHistory||[])].slice(0,200)})); notify(`${events.length} review suggestions created. No tasks were changed.`);
  };
  const applyReschedule = () => {
    if (!confirm("Move overdue tasks to today and following days, keeping up to three per day?")) return;
    setData(a=>{const nextTasks=rescheduleOverdue(a.tasks);return {...a,tasks:nextTasks,automationHistory:(a.automationHistory||[]).map((x:any)=>{if(x.status!=="pending-approval")return x;const previousDue=a.tasks.find(t=>t.id===x.taskId)?.due;return {...x,status:"approved",previousDue,approvedAt:new Date().toISOString()};})};}); notify("Overdue tasks rescheduled.");
  };
  const approveSuggestion = (event:any) => {
    setData(a=>({...a,tasks:a.tasks.map(t=>t.id===event.taskId?{...t,due:today()}:t),automationHistory:a.automationHistory.map((x:any)=>x.id===event.id?{...x,status:"approved",previousDue:a.tasks.find(t=>t.id===event.taskId)?.due,approvedAt:new Date().toISOString()}:x)}));
    notify("Suggestion approved; task moved to today.");
  };
  const dismissSuggestion = (event:any) => setData(a=>({...a,automationHistory:a.automationHistory.map((x:any)=>x.id===event.id?{...x,status:"dismissed"}:x)}));
  const undoSuggestion = (event:any) => {
    if (!event.previousDue) return;
    setData(a=>({...a,tasks:a.tasks.map(t=>t.id===event.taskId?{...t,due:event.previousDue}:t),automationHistory:a.automationHistory.map((x:any)=>x.id===event.id?{...x,status:"undone"}:x)}));
    notify("The task's previous date was restored.");
  };
  const logActivity = () => {
    const minutes=Math.max(1,Number(activity.minutes)||0);
    setData(a=>({...a,activityLogs:[{id:uid(),...activity,minutes,createdAt:new Date().toISOString()},...(a.activityLogs||[])]})); setActivity(x=>({...x,notes:""})); notify("Activity saved.");
  };
  const logSleep = () => {
    const hours=Number(sleep.hours); if (!Number.isFinite(hours)||hours<=0||hours>24) return notify("Enter a valid logged sleep duration.");
    setData(a=>({...a,sleepLogs:[{id:uid(),...sleep,hours,createdAt:new Date().toISOString()},...(a.sleepLogs||[])]})); setSleep(x=>({...x,hours:""})); notify("Sleep entry saved.");
  };
  const logWater = () => { const glasses=Math.max(1,Math.min(20,Number(water)||1)); setData(a=>({...a,hydration:[{id:uid(),date:today(),glasses,createdAt:new Date().toISOString()},...(a.hydration||[])]})); notify("Water log saved."); };
  const takeMedication = (id:string) => { setData(a=>({...a,medications:addMedicationTaken(a,id)})); notify("Marked as taken today. Follow your prescribed schedule; this is only a record."); };

  return <>
    <h2>Phase 11 · Automation & Smart Actions</h2>
    <div className="card settings">
      <h3><Sparkles size={17}/> Natural-language task creation</h3>
      <p className="muted">Describe a task in plain language. The app extracts a title, area, date, time and priority for your review; it does not silently schedule it.</p>
      <div className="actions"><input className="grow" value={request} onChange={e=>setRequest(e.target.value)} placeholder="e.g. Add urgent biology revision tomorrow at 6 pm"/><button className="secondary" onClick={prepareTask}><Plus size={14}/> Prepare</button></div>
      {pending.map(item=><div className="list-row" key={item.id}><span className="grow"><b>{item.title}</b><small>{item.area} · {item.due} · {item.time} · {item.priority}</small>{item.conflicts.map((c:any)=><small key={c.kind+c.taskId} className="high">{c.detail} Existing: {c.title}</small>)}</span><button className="secondary" onClick={()=>addPrepared(item,true)}>Add anyway</button><button className="icon-btn" onClick={()=>setPending(x=>x.filter(p=>p.id!==item.id))}>×</button></div>)}
      <h3>Notes / document text → tasks</h3>
      <textarea value={notesInput} onChange={e=>setNotesInput(e.target.value)} placeholder="Paste notes or action items, one per line…" rows={3}/><button className="secondary" onClick={tasksFromNotes}>Extract action items for review</button>
      <h3>Goal → actionable subtasks</h3>
      <div className="actions"><input className="grow" value={goal} onChange={e=>setGoal(e.target.value)} placeholder="Enter a goal to break into steps"/><select value={goalArea} onChange={e=>setGoalArea(e.target.value)}><option>Personal</option><option>Study</option><option>Career</option><option>Health</option></select><button className="secondary" onClick={makeSubtasks}>Generate steps</button></div>
      {pending.length>1 && <button className="secondary" onClick={addAllPending}>Approve and add all conflict-free steps</button>}
      <h3>Conditional automation rules</h3>
      <p className="muted">Rules create review suggestions only. No background action runs without your approval.</p>
      <div className="actions"><input className="grow" value={ruleName} onChange={e=>setRuleName(e.target.value)} placeholder="Rule name"/><select value={ruleType} onChange={e=>setRuleType(e.target.value)}><option value="overdue">When a task becomes overdue</option></select><button className="secondary" onClick={addRule}>Add rule</button></div>
      {(d.automationRules||[]).map((r:any)=><div className="list-row" key={r.id}><span className="grow"><b>{r.name}</b><small>Trigger: {r.trigger} · Approval required</small></span><input type="checkbox" checked={!!r.enabled} onChange={e=>setData(a=>({...a,automationRules:a.automationRules.map((x:any)=>x.id===r.id?{...x,enabled:e.target.checked}:x)}))}/><button className="icon-btn" onClick={()=>setData(a=>({...a,automationRules:a.automationRules.filter((x:any)=>x.id!==r.id)}))}>×</button></div>)}
      <div className="actions"><button className="secondary" onClick={runRules}>Review overdue tasks</button><button className="secondary" onClick={applyReschedule}>Approve reschedule suggestions</button></div>
      {(d.automationHistory||[]).slice(0,8).map((x:any)=><div className="list-row" key={x.id}><span className="grow">{x.message}<small>{x.status} · {new Date(x.createdAt).toLocaleString()}</small></span>{x.status==="pending-approval"&&<><button className="secondary" onClick={()=>approveSuggestion(x)}>Approve</button><button className="secondary" onClick={()=>dismissSuggestion(x)}>Dismiss</button></>}{x.status==="approved"&&x.previousDue&&<button className="secondary" onClick={()=>undoSuggestion(x)}>Undo</button>}</div>)}
    </div>

    <h2>Phase 12 · Health, Fitness & Lifestyle</h2>
    <div className="grid">
      <div className="card settings"><h3><Activity size={17}/> Activity log</h3><div className="fields"><label>Activity<input value={activity.name} onChange={e=>setActivity(x=>({...x,name:e.target.value}))}/></label><label>Minutes<input type="number" min="1" value={activity.minutes} onChange={e=>setActivity(x=>({...x,minutes:e.target.value}))}/></label><label>Date<input type="date" value={activity.date} onChange={e=>setActivity(x=>({...x,date:e.target.value}))}/></label><label>Notes<input value={activity.notes} onChange={e=>setActivity(x=>({...x,notes:e.target.value}))}/></label></div><button className="secondary" onClick={logActivity}>Save activity</button></div>
      <div className="card settings"><h3><HeartPulse size={17}/> Sleep & hydration log</h3><div className="fields"><label>Sleep hours<input type="number" min="0.1" max="24" step="0.1" value={sleep.hours} onChange={e=>setSleep(x=>({...x,hours:e.target.value}))} placeholder="Hours slept"/></label><label>Sleep date<input type="date" value={sleep.date} onChange={e=>setSleep(x=>({...x,date:e.target.value}))}/></label></div><button className="secondary" onClick={logSleep}>Save sleep</button><div className="actions"><input aria-label="Glasses of water" type="number" min="1" max="20" value={water} onChange={e=>setWater(e.target.value)}/><button className="secondary" onClick={logWater}>Log water</button></div></div>
    </div>
    <div className="card"><h3>Health overview · based on your logs</h3><div className="grid"><div className="list-row">Activity sessions this week <b>{health.workoutsThisWeek}</b></div><div className="list-row">Activity minutes <b>{health.workoutMinutesThisWeek}</b></div><div className="list-row">Average logged sleep <b>{health.sleepAverageHours===null?"—":`${health.sleepAverageHours.toFixed(1)} h`}</b></div><div className="list-row">Water logged today <b>{health.waterToday} glass(es)</b></div><div className="list-row">Meals logged this week <b>{health.mealsThisWeek}</b></div><div className="list-row">Medication list <b>{health.medicationCount}</b></div></div><p className="muted">{health.recoveryNote} Health records are self-reported and do not diagnose or recommend medication changes.</p></div>
    <div className="card"><h3>Medication adherence record</h3>{d.medications.length?d.medications.map((m:any)=><div className="list-row" key={m.id}><span className="grow"><b>{m.name}</b><small>{m.instruction||"Use only as prescribed"} · {m.takenLog?.includes(today())?"Recorded taken today":"No taken entry today"}</small></span><button className="secondary" disabled={!!m.takenLog?.includes(today())} onClick={()=>takeMedication(m.id)}><CheckCircle2 size={14}/> Mark taken</button></div>):<p className="muted">Add medicines in the Medication Reminder agent to track entries here.</p>}</div>

    <h2>Phase 13 · Analytics & Life Dashboard</h2>
    <div className="card settings"><div className="between"><h3><CalendarClock size={17}/> Life dashboard</h3><select value={period} onChange={e=>setPeriod(e.target.value as Period)}><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></select></div><p className="muted">{analytics.start} to {analytics.end} · calculated from stored records only.</p>
      <div className="grid"><div className="list-row">Tasks completed <b>{analytics.tasksCompleted}</b></div><div className="list-row">Task completion rate <b>{analytics.completionRate===null?"No data":`${analytics.completionRate}%`}</b></div><div className="list-row">Study completed <b>{analytics.studyCompleted}</b></div><div className="list-row">Activity sessions <b>{analytics.activitySessions}</b></div><div className="list-row">Activity minutes <b>{analytics.activityMinutes}</b></div><div className="list-row">Average sleep <b>{analytics.sleepAverageHours===null?"No data":`${analytics.sleepAverageHours.toFixed(1)} h`}</b></div><div className="list-row">Income <b>₹{analytics.income.toFixed(2)}</b></div><div className="list-row">Expenses <b>₹{analytics.expenses.toFixed(2)}</b></div><div className="list-row">Goals in progress <b>{analytics.goalsInProgress}</b></div><div className="list-row">Goals completed <b>{analytics.goalsCompleted}</b></div></div>
      <h3>Progress trend</h3>{analytics.daily.map(day=>{const max=Math.max(1,...analytics.daily.map(x=>x.tasksCompleted+x.activityMinutes/30));const value=day.tasksCompleted+day.activityMinutes/30;return <div className="list-row" key={day.date}><span className="grow">{day.label || day.date}<div style={{height:7,background:"var(--line, #394150)",borderRadius:8,overflow:"hidden",marginTop:5}}><div style={{height:"100%",width:`${Math.round(value/max*100)}%`,background:"var(--accent, #7c9cff)"}}/></div></span><span>{day.tasksCompleted} tasks · {day.activityMinutes} activity min</span></div>})}
      <div className="actions"><button className="secondary" onClick={()=>downloadText(`life-os-${period}-report.csv`,analyticsCsv(d,period),"text/csv;charset=utf-8")}><Download size={14}/> Export spreadsheet (CSV)</button><button className="secondary" onClick={()=>window.print()}><Download size={14}/> Print / save as PDF</button></div>
      <p className="muted">No predictive claims or productivity score are generated from missing data. PDF uses the device/browser print-to-PDF option. External wearables, Health Connect and medical-record imports require additional platform/provider integrations and are not represented as connected here.</p>
    </div>
  </>;
}
