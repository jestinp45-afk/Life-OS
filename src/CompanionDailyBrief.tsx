import React from "react";
import { CalendarCheck, CheckCircle2, Clock3, GraduationCap, Sparkles, Sun, Moon } from "lucide-react";
import type { ProactiveBrief } from "./agents/proactive";

type Props = {
  brief: ProactiveBrief;
  doneToday: number;
  openToday: number;
  overdue: number;
  studyOpen: number;
  onMorning: () => void;
  onEvening: () => void;
};

/** A transparent, local-record daily overview; it does not claim to be external research. */
export default function CompanionDailyBrief({ brief, doneToday, openToday, overdue, studyOpen, onMorning, onEvening }: Props) {
  const signals = brief.signals.slice(0, 3);
  return (
    <section className="companion-daily-brief card" aria-labelledby="companion-daily-brief-title">
      <div className="between companion-daily-brief-heading">
        <div>
          <small className="eyebrow">YOUR PERSONAL ASSISTANT</small>
          <h2 id="companion-daily-brief-title">Your day, at a glance</h2>
          <p className="muted">A practical overview based on information recorded in Life-OS.</p>
        </div>
        <span className="companion-daily-brief-icon"><Sparkles size={19}/></span>
      </div>
      <div className="companion-daily-stats">
        <div><CalendarCheck size={16}/><b>{openToday}</b><span>Due today</span></div>
        <div><CheckCircle2 size={16}/><b>{doneToday}</b><span>Completed</span></div>
        <div><Clock3 size={16}/><b>{overdue}</b><span>Overdue</span></div>
        <div><GraduationCap size={16}/><b>{studyOpen}</b><span>Open study items</span></div>
      </div>
      <div className="companion-daily-summary">
        <b>{brief.summary}</b>
        {signals.length > 0 ? (
          <ul>{signals.map(signal => <li key={signal.id}><span>{signal.area}</span>{signal.title}: {signal.detail}</li>)}</ul>
        ) : <p className="muted">No urgent planning signals were found in the available records. Keep your schedule flexible.</p>}
      </div>
      <div className="actions companion-daily-actions">
        <button className="primary" onClick={onMorning}><Sun size={15}/> Talk through my day</button>
        <button className="secondary" onClick={onEvening}><Moon size={15}/> Evening reflection</button>
      </div>
      <small className="companion-daily-disclaimer">This is a rules-based planning aid, not a prediction. Missing or unrecorded information is not assumed.</small>
    </section>
  );
}
