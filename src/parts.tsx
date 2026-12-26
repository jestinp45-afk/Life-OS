import { AGENTS } from "./data";

export function Report({ title, rows }: { title: string; rows: string[] }) {
  return <div className="card"><h3>{title}</h3>{rows.map(x => <div className="list-row" key={x}>{x}</div>)}</div>;
}
export function Findings({ findings }: { findings: any[] }) {
  return <div className="grid">{findings.map(f => <div className="card" key={f.id}><small>{AGENTS.find(a => a.id === f.agentId)?.name} · {f.priority}</small><h3>{f.title}</h3><p>{f.detail}</p></div>)}{!findings.length && <p className="muted">No findings. Run agents to review your records.</p>}</div>;
}
export function Setting({ title, detail, value, change }: { title: string; detail: string; value: boolean; change: (v: boolean) => void }) {
  return <div className="setting"><div><b>{title}</b><small>{detail}</small></div><input type="checkbox" checked={value} onChange={e => change(e.target.checked)} /></div>;
}
