import { useMemo, useState } from "react";
import { Activity, CalendarClock, Download, HeartPulse, Plus, Sparkles } from "lucide-react";
import type { Data, Priority } from "./types";
import { uid } from "./util";
import { today } from "./dates";
import { detectTaskConflicts, goalToSubtasks, parseTaskRequest, rescheduleOverdue, runAutomationRules } from "./automation";
import { buildHealthSummary } from "./health";
import { analyticsCsv, buildAnalytics, type Period } from "./analytics";
import { expectAway } from "./storage";

type Section = "automation" | "health" | "analytics" | "all";
type Props = { d: Data; setData: (updater: (current: Data) => Data) => void; notify: (message: string) => void; view?: Section };
const downloadText = (name: string, content: string, type: string) => {
  const url = URL.createObjectURL(new Blob([content], {type})); const a = document.createElement("a"); a.href=url; a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
};

export default function LifeModules({ d, setData, notify, view = "all" }: Props) {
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
    const { conflicts: _conflicts, ...task } = item;
    setData(a=>({...a,tasks:[{...task,id:item.id,done:false,remind:true},...a.tasks]}));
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
    const eligible = pending.filter(x => !x.conflicts.length);
    const blocked = pending.filter(x => x.conflicts.length);
    if (!eligible.length) return notify("Every prepared item has a conflict. Review each one before adding it.");
    setData(a => ({ ...a, tasks: [...eligible.map(({ conflicts: _conflicts, ...x }) => ({ ...x, done: false, remind: true })), ...a.tasks] }));
    setPending(blocked);
    notify(`${eligible.length} conflict-free task(s) added. ${blocked.length ? `${blocked.length} item(s) remain for review.` : ""}`.trim());
  };
  const addRule = () => {
    if (!ruleName.trim()) return;
    setData(a=>({...a,automationRules:[{id:uid(),name:ruleName.trim(),trigger:ruleType,enabled:true,createdAt:new Date().toISOString(),requiresApproval:true},...(a.automationRules||[])]}));
    setRuleName(""); notify("Approval-gated automation rule created.");
  };
  const runRules = () => {
    const result = runAutomationRules(d);
    const events = result.events.map(event => ({ ...event, status: "pending-approval" }));
    if (!events.length) return notify("No new overdue tasks need review.");
    setData(a => ({ ...a, tasks: result.tasks, automationHistory: [...events, ...(a.automationHistory || [])].slice(0, 200) }));
    notify(`${events.length} approval request(s) created. No task dates were changed.`);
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

  return <>
    {(view === "all" || view === "automation") && <>
    <h2>Automation & Smart Actions</h2>
    <div className="card settings">
      <h3><Sparkles size={17}/> Natural-language task creation</h3>
      <p className="muted">Describe a task in plain language. The app extracts a title, area, date, time and priority for your review; it does not silently schedule it.</p>
      <div className="actions"><input className="grow" value={request} onChange={e=>setRequest(e.target.value)} placeholder="e.g. Add urgent biology revision tomorrow at 6 pm"/><button className="secondary" onClick={prepareTask}><Plus size={14}/> Prepare</button></div>
      {pending.map(item=><div className="list-row" key={item.id}><span className="grow"><b>{item.title}</b><small>{item.area} · {item.due} · {item.time} · {item.priority}</small>{item.conflicts.map((c:any)=><small key={c.kind+c.taskId} className="high">{c.detail} Existing: {c.title}</small>)}</span><button className="secondary" onClick={()=>addPrepared(item,true)}>Add anyway</button><button className="icon-btn" onClick={()=>setPending(x=>x.filter(p=>p.id!==item.id))}>×</button></div>)}
      <h3>Notes / document text → tasks</h3>
      <p className="muted">Paste text or import a small TXT, Markdown or CSV file. Extracted tasks stay in a review queue until you add them.</p>
      <input type="file" accept=".txt,.md,.csv,text/plain,text/markdown,text/csv" onClick={expectAway} onChange={async e=>{const file=e.target.files?.[0];e.target.value="";if(!file)return;if(file.size>200000){notify("Choose a text file smaller than 200 KB.");return;}try{setNotesInput((await file.text()).slice(0,40000));notify(`Loaded ${file.name}. Review the text before extracting tasks.`);}catch{notify("This file could not be read as text.");}}}/>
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
    </>}

    {(view === "all" || view === "health") && <>
    <h2>Health, Fitness & Lifestyle</h2>
    <div className="grid">
      <div className="card settings"><h3><Activity size={17}/> Activity log</h3><div className="fields"><label>Activity<input value={activity.name} onChange={e=>setActivity(x=>({...x,name:e.target.value}))}/></label><label>Minutes<input type="number" min="1" value={activity.minutes} onChange={e=>setActivity(x=>({...x,minutes:e.target.value}))}/></label><label>Date<input type="date" value={activity.date} onChange={e=>setActivity(x=>({...x,date:e.target.value}))}/></label><label>Notes<input value={activity.notes} onChange={e=>setActivity(x=>({...x,notes:e.target.value}))}/></label></div><button className="secondary" onClick={logActivity}>Save activity</button></div>
      <div className="card settings"><h3><HeartPulse size={17}/> Sleep & hydration log</h3><div className="fields"><label>Sleep hours<input type="number" min="0.1" max="24" step="0.1" value={sleep.hours} onChange={e=>setSleep(x=>({...x,hours:e.target.value}))} placeholder="Hours slept"/></label><label>Sleep date<input type="date" value={sleep.date} onChange={e=>setSleep(x=>({...x,date:e.target.value}))}/></label><label>How did you feel about the sleep?<select value={sleep.quality} onChange={e=>setSleep(x=>({...x,quality:e.target.value}))}><option value="">Not recorded</option><option value="Good">Good</option><option value="Okay">Okay</option><option value="Poor">Poor</option></select></label></div><button className="secondary" onClick={logSleep}>Save sleep</button><div className="actions"><input aria-label="Glasses of water" type="number" min="1" max="20" value={water} onChange={e=>setWater(e.target.value)}/><button className="secondary" onClick={logWater}>Log water</button></div></div>
    </div>
    <div className="card"><h3>Health overview · based on your logs</h3><div className="grid"><div className="list-row">Activity sessions this week <b>{health.workoutsThisWeek}</b></div><div className="list-row">Activity minutes <b>{health.workoutMinutesThisWeek}</b></div><div className="list-row">Average logged sleep <b>{health.sleepAverageHours===null?"—":`${health.sleepAverageHours.toFixed(1)} h`}</b></div><div className="list-row">Sleep quality entries <b>{health.sleepQualityEntries}</b></div><div className="list-row">Water logged today <b>{health.waterToday} glass(es)</b></div><div className="list-row">Meals logged this week <b>{health.mealsThisWeek}</b></div><div className="list-row">Medication list <b>{health.medicationCount}</b></div><div className="list-row">Marked taken today <b>{health.medicationTakenToday}</b></div></div><p className="muted">{health.recoveryNote} Health records are self-reported and do not diagnose or recommend medication changes.</p></div>
    </>}

    {(view === "all" || view === "analytics") && <>
    <h2>Life Analytics</h2>
    <div className="card settings"><div className="between"><h3><CalendarClock size={17}/> Life dashboard</h3><select value={period} onChange={e=>setPeriod(e.target.value as Period)}><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></select></div><p className="muted">{analytics.start} to {analytics.end} · calculated from stored records only.</p>
      <div className="grid"><div className="list-row">Tasks completed <b>{analytics.tasksCompleted}</b></div><div className="list-row">Task completion rate <b>{analytics.completionRate===null?"No data":`${analytics.completionRate}%`}</b></div><div className="list-row">Study completed <b>{analytics.studyCompleted}</b></div><div className="list-row">Activity sessions <b>{analytics.activitySessions}</b></div><div className="list-row">Activity minutes <b>{analytics.activityMinutes}</b></div><div className="list-row">Average sleep <b>{analytics.sleepAverageHours===null?"No data":`${analytics.sleepAverageHours.toFixed(1)} h`}</b></div><div className="list-row">Sleep quality entries <b>{analytics.sleepQualityEntries}</b></div><div className="list-row">Hydration logged <b>{analytics.hydrationGlasses} glasses</b></div><div className="list-row">Meals logged <b>{analytics.mealsLogged}</b></div><div className="list-row">Medication doses marked taken <b>{analytics.medicationDosesLogged}</b></div><div className="list-row">Income <b>₹{analytics.income.toFixed(2)}</b></div><div className="list-row">Expenses <b>₹{analytics.expenses.toFixed(2)}</b></div><div className="list-row">Goals in progress <b>{analytics.goalsInProgress}</b></div><div className="list-row">Goals completed <b>{analytics.goalsCompleted}</b></div></div>
      <h3>Activity calendar</h3><p className="muted">Each tile represents recorded tasks, activity or hydration. Empty tiles mean no matching records were logged.</p><div className="activity-heatmap" role="list" aria-label="Activity calendar">{analytics.daily.map(day=>{const value=day.tasksCompleted+day.activityMinutes/30+day.hydrationGlasses/4;const intensity=value===0?0:value<1?1:value<3?2:3;return <div className={`heat-cell level-${intensity}`} role="listitem" title={`${day.date}: ${day.tasksCompleted} tasks, ${day.activityMinutes} activity minutes, ${day.hydrationGlasses} glasses`} aria-label={`${day.date}, activity level ${intensity}`} key={day.date}><span>{day.label || day.date}</span></div>;})}</div>
      <h3>Progress trend</h3>{analytics.daily.map(day=>{const max=Math.max(1,...analytics.daily.map(x=>x.tasksCompleted+x.activityMinutes/30));const value=day.tasksCompleted+day.activityMinutes/30;return <div className="list-row" key={day.date}><span className="grow">{day.label || day.date}<div style={{height:7,background:"var(--line, #394150)",borderRadius:8,overflow:"hidden",marginTop:5}}><div style={{height:"100%",width:`${Math.round(value/max*100)}%`,background:"var(--gradient-main, #7c9cff)"}}/></div></span><span>{day.tasksCompleted} tasks · {day.activityMinutes} activity min</span></div>})}
      <div className="actions"><button className="secondary" onClick={()=>downloadText(`life-os-${period}-report.csv`,analyticsCsv(d,period),"text/csv;charset=utf-8")}><Download size={14}/> Export spreadsheet (CSV)</button><button className="secondary" onClick={()=>window.print()}><Download size={14}/> Print / save as PDF</button></div>
      <p className="muted">No predictive claims or productivity score are generated from missing data. PDF uses the device/browser print-to-PDF option. External wearables, Health Connect and medical-record imports require additional platform/provider integrations and are not represented as connected here.</p>
    </div>
    </>}
  </>;
}
