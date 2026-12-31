import { useEffect, useMemo, useState } from "react";
import { Bookmark, ExternalLink, Globe2, Search, CalendarDays, ShieldCheck, Filter, RefreshCw, ChevronDown } from "lucide-react";
import type { AutonomyAlert } from "./types";
import { isOpportunityDeadlinePassed, matchesOpportunityFilters } from "./opportunityUtils";

type Props = { opportunities: AutonomyAlert[]; savedIds: string[]; remindedIds: string[]; canRefresh: boolean; refreshing: boolean; onRefresh: () => void; onSave: (id: string) => void; onReminder: (item: AutonomyAlert) => void };
const CATEGORIES = [
  ["all", "All"], ["volunteering", "Volunteering"], ["summits-forums", "Summits & forums"],
  ["conferences", "Conferences"], ["fellowships", "Fellowships"], ["scholarships", "Scholarships"],
  ["leadership", "Leadership"], ["health-humanitarian", "Health & humanitarian"],
  ["internships", "Internships"], ["training", "Training"],
] as const;
const statusText = (value: string) => value.replaceAll("-", " ").replace(/\b\w/g, x => x.toUpperCase());
export default function GlobalOpportunities({ opportunities, savedIds, remindedIds, canRefresh, refreshing, onRefresh, onSave, onReminder }: Props) {
  const [category, setCategory] = useState<string>("all");
  const [view, setView] = useState<"all"|"saved">("all");
  const [query, setQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(24);
  const saved = new Set(savedIds);
  useEffect(() => { setVisibleCount(24); }, [category, view, query]);
  const rows = useMemo(() => opportunities.filter(item => matchesOpportunityFilters(item,{category,query,savedIds,savedOnly:view === "saved"})).sort((a,b) => {
    const aOpen = a.details?.applicationStatus === "open" && !isOpportunityDeadlinePassed(a.applicationDeadline || a.details?.applicationDeadline) ? 1 : 0;
    const bOpen = b.details?.applicationStatus === "open" && !isOpportunityDeadlinePassed(b.applicationDeadline || b.details?.applicationDeadline) ? 1 : 0;
    return bOpen-aOpen || b.retrievedAt.localeCompare(a.retrievedAt);
  }), [opportunities, savedIds, category, view, query]);
  return <section className="global-opportunities card" aria-labelledby="global-opportunities-title">
    <div className="between global-opportunities-heading"><div><small className="eyebrow">GLOBAL OPPORTUNITIES · OFFICIAL-SOURCE DISCOVERY</small><h2 id="global-opportunities-title"><Globe2 size={19}/> Global opportunities</h2><p className="muted">UN volunteering, youth summits, international forums, fellowships, leadership and public-health programmes.</p></div><div className="global-opportunities-heading-actions"><span className="state-pill">{opportunities.length} listings</span><button type="button" className="secondary" disabled={!canRefresh||refreshing} onClick={onRefresh} title={canRefresh?"Scan approved official sources":"Enable background discovery in Managers & Agents first"}><RefreshCw size={14} className={refreshing?"spin":""}/>{refreshing?"Scanning…":"Scan official sources"}</button></div></div>
    <div className="global-opportunity-tools">
      <label className="global-opportunity-search"><Search size={16}/><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search programmes, country or organiser" aria-label="Search global opportunities"/></label>
      <div className="segmented-control" role="group" aria-label="Opportunity view"><button type="button" className={view === "all" ? "active" : ""} onClick={()=>setView("all")}>All</button><button type="button" className={view === "saved" ? "active" : ""} onClick={()=>setView("saved")}>Saved ({savedIds.length})</button></div>
    </div>
    <div className="global-opportunity-filters" aria-label="Filter opportunities">{CATEGORIES.map(([id,label])=><button key={id} type="button" className={category===id?"active":""} onClick={()=>setCategory(id)}><Filter size={12}/>{label}</button>)}</div>
    {!rows.length ? <div className="global-opportunity-empty"><Globe2 size={23}/><b>{opportunities.length ? "No matching opportunities" : "No opportunity listings have been retrieved yet"}</b><span>{opportunities.length ? "Try another category or search term. New listings appear after an enabled research scan." : "Enable background discovery in Managers & Agents, save your interests and run a research scan. Life-OS will not invent deadlines or claim a programme is open without source evidence."}</span></div> : <div className="global-opportunity-list">{rows.slice(0,visibleCount).map(item=>{
      const details=item.details||{}; const deadline=item.applicationDeadline||details.applicationDeadline||undefined; const passed=isOpportunityDeadlinePassed(deadline); const savedItem=saved.has(item.id); const reminderSet=remindedIds.includes(item.id);
      return <article className="global-opportunity-item" key={item.id}>
        <div className="between global-opportunity-item-top"><div><b>{item.title}</b><small>{details.organiser || item.publisher || "Organiser not identified"}{details.country ? ` · ${details.country}` : ""}</small></div><span className={`state-pill ${item.centralStatus === "verified" ? "good" : item.centralStatus === "conflicting" ? "bad" : "warn"}`}>{statusText(item.centralStatus)}</span></div>
        <p>{item.summary}</p>
        <div className="global-opportunity-tags">{(details.categories||[]).slice(0,4).map(tag=><span key={tag}>{tag.replaceAll("-"," ")}</span>)}{details.applicationStatus && <span>{`Application: ${statusText(passed ? "deadline-passed" : details.applicationStatus)}`}</span>}</div>
        <div className="global-opportunity-meta">
          <span><CalendarDays size={13}/> {item.eventDate ? `Event ${item.eventDate}` : "Event date not confirmed"}</span>
          <span><CalendarDays size={13}/> {deadline ? `Deadline ${deadline}${passed?" · passed":""}` : "Deadline not confirmed"}</span>
          <span><ShieldCheck size={13}/> {details.funding || "Funding not stated"}</span>
        </div>
        {details.eligibility && <p className="global-opportunity-eligibility"><b>Eligibility:</b> {details.eligibility}</p>}
        {!!item.limitations?.length && <details className="global-opportunity-limitations"><summary>Verification notes ({item.limitations.length})</summary><ul>{item.limitations.slice(0,6).map((note,index)=><li key={index}>{note}</li>)}</ul></details>}
        <div className="global-opportunity-actions"><a href={item.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={14}/> Open official source</a><div className="global-opportunity-action-group"><button type="button" className={savedItem?"secondary":"primary"} onClick={()=>onSave(item.id)}><Bookmark size={14}/>{savedItem?"Saved":"Save opportunity"}</button><button type="button" className="secondary" disabled={!reminderSet&&(!deadline||passed||details.applicationStatus==="closed")} onClick={()=>onReminder(item)}>{reminderSet?"Remove reminder":"Remind me"}</button></div></div>
      </article>;
    })}</div>}
    {rows.length>visibleCount&&<button type="button" className="secondary global-opportunity-more" onClick={()=>setVisibleCount(count=>count+24)}><ChevronDown size={15}/> Show more ({rows.length-visibleCount} remaining)</button>}
    <p className="global-opportunity-disclaimer">Listings are discovery leads, not endorsements. Check the organiser’s original page for current eligibility, application status, costs, visa conditions and deadlines before applying. A “verified” status means the available source fields passed Life-OS checks; it does not guarantee an opportunity or its organiser. Deadline reminders are scheduled locally on this device and require notification permission.</p>
  </section>;
}
