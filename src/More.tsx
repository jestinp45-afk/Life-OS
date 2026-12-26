import { Share } from "@capacitor/share";
import { useState, type Dispatch, type SetStateAction } from "react";
import { thisMonth, today } from "./dates";
import { total, uid } from "./util";
import type { Data } from "./types";

const SKIN = ["Gentle cleanse", "Moisturise", "Sunscreen (morning)", "Remove sunscreen (night)"];
const IDEAS = ["One thing I learned this week", "A book or article that changed my view", "A small win and what it took", "A question for people in my field"];

export default function More({ d, setData, show }: { d: Data; setData: Dispatch<SetStateAction<Data>>; show: string }) {
  const [monthly, setMonthly] = useState("");
  const [years, setYears] = useState("5");
  const [rate, setRate] = useState("6");
  const [thing, setThing] = useState("");
  const [post, setPost] = useState("");

  const add = (x: object) => setData(a => ({ ...a, log: [{ id: uid(), date: today(), ...x }, ...a.log].slice(0, 2000) }));
  const drop = (id: string) => setData(a => ({ ...a, log: a.log.filter(l => l.id !== id) }));
  const change = (id: string, x: object) => setData(a => ({ ...a, log: a.log.map(l => l.id === id ? { ...l, ...x } : l) }));
  const of = (kind: string) => d.log.filter(l => l.kind === kind);

  const month = thisMonth();
  const sum = (rows: any[]) => total(rows.filter(x => x.date?.startsWith(month)));
  const income = sum(d.income), spent = sum(d.expenses);
  const cats: Record<string, number> = {};
  d.expenses.filter(x => x.date?.startsWith(month)).forEach(x => { const c = x.category || "Uncategorised"; cats[c] = (cats[c] || 0) + Number(x.amount || 0); });
  const n = Number(years) * 12, r = Number(rate) / 1200, m = Number(monthly);
  const future = r ? m * ((Math.pow(1 + r, n) - 1) / r) : m * n;
  const water = of("water").filter(l => l.date === today()).length;
  const skinDone = (step: string) => of("skin").find(l => l.date === today() && l.step === step);

  return <>
    {show === "personal" && <div className="card"><h3>Money guide</h3>
      <p>This month: income ₹{income}, spent ₹{spent}, left ₹{income - spent}.</p>
      {income > 0 && <p>50/30/20 starting point: needs ₹{Math.round(income * 0.5)}, wants ₹{Math.round(income * 0.3)}, savings ₹{Math.round(income * 0.2)}.</p>}
      {Object.entries(cats).sort((a, b) => b[1] - a[1]).map(([c, v]) => <div className="list-row" key={c}>{c}: ₹{v}</div>)}
      {spent > 0 && <p className="muted">An emergency fund of 3 to 6 months of spending is a common first target.</p>}
      <p>Savings calculator (monthly ₹, years, assumed yearly %)</p>
      <div className="actions">
        <input type="number" placeholder="Monthly ₹" value={monthly} onChange={e => setMonthly(e.target.value)} />
        <input type="number" value={years} onChange={e => setYears(e.target.value)} />
        <input type="number" value={rate} onChange={e => setRate(e.target.value)} />
      </div>
      {m > 0 && <p>You put in ₹{Math.round(m * n)}; illustration of value: ₹{Math.round(future)}. Returns are not guaranteed.</p>}
    </div>}
    {show === "personal" && <div className="card"><h3>Before you invest</h3>
      {["Do I have an emergency fund?", "Do I understand how this earns money?", "Can I afford to lose part of it?", "Have I checked fees and official filings?", "Am I acting on a tip or hype?"].map(q => <div className="list-row" key={q}>{q}</div>)}
      <p><a href="https://investor.sebi.gov.in" target="_blank" rel="noreferrer">SEBI investor education</a> · <a href="https://www.nseindia.com" target="_blank" rel="noreferrer">NSE India</a></p>
    </div>}
    {show === "work" && <div className="card"><h3>Don’t let me forget</h3>
      <div className="actions"><input placeholder="e.g. Certificate is in the blue folder" value={thing} onChange={e => setThing(e.target.value)} /><button className="secondary" onClick={() => { if (thing.trim()) { add({ kind: "memo", text: thing.trim() }); setThing(""); } }}>Save</button></div>
      {of("memo").map(l => <div className="list-row" key={l.id}>{l.text} <button className="icon-btn" onClick={() => drop(l.id)}>×</button></div>)}
    </div>}
    {show === "personal" && <div className="card"><h3>Social media planner</h3>
      <p className="muted">Idea: {IDEAS[new Date().getDate() % IDEAS.length]}</p>
      <div className="actions"><input placeholder="Write a draft" value={post} onChange={e => setPost(e.target.value)} /><button className="secondary" onClick={() => { if (post.trim()) { add({ kind: "post", text: post.trim(), posted: false }); setPost(""); } }}>Save draft</button></div>
      {of("post").map(l => <div className="list-row" key={l.id}>{l.text} {l.posted ? "· posted" : ""}
        <div className="actions">
          <button className="secondary" onClick={() => Share.share({ text: l.text }).catch(() => {})}>Share</button>
          <button className="secondary" onClick={() => change(l.id, { posted: !l.posted })}>{l.posted ? "Undo" : "Mark posted"}</button>
          <button className="secondary" onClick={() => drop(l.id)}>Delete</button>
        </div>
      </div>)}
    </div>}
    {show === "health" && <div className="card"><h3>Skin routine</h3>
      {SKIN.map(s => <div className="row" key={s}><input type="checkbox" checked={!!skinDone(s)} onChange={() => { const x = skinDone(s); if (x) drop(x.id); else add({ kind: "skin", step: s }); }} /><span>{s}</span></div>)}
      <p className="muted">Patch-test new products. See a dermatologist for pain, spreading rash or lasting changes.</p>
    </div>}
    {show === "health" && <div className="card"><h3>Water today: {water} glass(es)</h3>
      <button className="secondary" onClick={() => add({ kind: "water" })}>+ 1 glass</button>
    </div>}
  </>;
}
