import { CapacitorHttp } from "@capacitor/core";
import { TextToSpeech } from "@capacitor-community/text-to-speech";
import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { byPriority, runAll } from "./agents/engine";
import { addDays, today, toDateTime } from "./dates";
import { toggleTask } from "./tasks";
import { uid } from "./util";
import type { Data } from "./types";

type Act = { title: string; min: number; energy: number; steps: string };
const ACTS: Act[] = [
  { title: "Study session", min: 25, energy: 2, steps: "Pick one topic. Put the phone away. Study. Write 3 things you learned." },
  { title: "Breathing", min: 5, energy: 1, steps: "Sit comfortably. Breathe in for 4, out for 6. Repeat gently." },
  { title: "Meditation", min: 10, energy: 1, steps: "Sit still. Notice your breath. When your mind wanders, return to it." },
  { title: "Stretching and mobility", min: 10, energy: 1, steps: "Neck, shoulders, hips and legs. Move slowly and stop if it hurts." },
  { title: "Light exercise", min: 15, energy: 2, steps: "Warm up. Do squats, wall push-ups and marching. Cool down." },
  { title: "Short walk", min: 10, energy: 1, steps: "Drink water. Walk at an easy pace. Stretch." },
  { title: "Evening wind-down", min: 15, energy: 1, steps: "Dim lights. Put screens away. Prepare for tomorrow. Breathe slowly." },
  { title: "Vocabulary practice", min: 5, energy: 1, steps: "Read today's word. Say it aloud. Use it in two sentences." },
  { title: "Money check", min: 10, energy: 2, steps: "Add today's spending. Compare with your budget." },
];
const WORDS = [["resilient", "recovers quickly from difficulty"], ["concise", "short and clear"], ["advocate", "to publicly support"], ["consensus", "general agreement"], ["mitigate", "to make less harmful"], ["equitable", "fair to everyone"], ["diligent", "careful and hard-working"], ["pragmatic", "practical"], ["delegate", "a representative"], ["sustainable", "able to continue without harm"], ["transparent", "open and honest"], ["collaborate", "work together"], ["mandate", "official authority to act"], ["allocate", "set aside for a purpose"], ["credible", "believable"], ["initiative", "a new plan of action"], ["inclusive", "open to everyone"], ["verify", "check that something is true"]];
const LESSONS = ["Medical: your heart is a pump. One side sends blood to the lungs, the other to the body.", "Security: phishing is a fake message that tricks you into giving away secrets. Check the sender and link.", "Medical: antibiotics act against bacteria, not viruses such as the common cold.", "Security: only test systems you own or have written permission to test.", "Medical: vaccines train your immune system to recognise a germ before you meet it.", "Security: a password manager and two-step sign-in stop many account takeovers."];
LESSONS.push(
  "Medical: blood pressure is the force of blood against artery walls.",
  "Security: install updates quickly, because many of them close known holes.",
  "Medical: insulin helps move sugar from your blood into your cells.",
  "Security: encryption scrambles data so that only someone with the key can read it.",
  "Medical: washing hands with soap removes many germs.",
  "Security: a firewall controls which network connections are allowed.",
  "Medical: your kidneys filter blood and make urine.",
  "Security: keep a backup that is separate from your device.",
);
const ROADMAP = ["Pick one organisation and read its current vacancies", "List the degree, experience and languages those roles ask for", "Practise English writing for 20 minutes", "Find one volunteering or internship option", "Update your CV with one achievement"];
// Typical Indian produce; it varies by region.
// Broad regional guide; local markets differ.
const season = (date: Date, city?: { name: string; lat: number }) => {
  const m = date.getMonth();
  if (city && /India$/.test(city.name)) {
    const south = city.lat < 20;
    if (m >= 10 || m <= 1) return south ? "banana, papaya, sapota, drumstick, beans" : "guava, orange, amla, carrot, spinach, peas";
    if (m <= 5) return south ? "mango, jackfruit, watermelon, cucumber" : "mango, muskmelon, bottle gourd, cucumber";
    return "jamun, pear, pomegranate, ridge gourd, okra";
  }
  if (!city) return "set your city above for a regional list";
  if (Math.abs(city.lat) < 23.5) return "banana, papaya, pineapple, leafy greens";
  const s = city.lat < 0 ? (m + 6) % 12 : m;
  return s >= 2 && s <= 4 ? "asparagus, peas, strawberries" : s >= 5 && s <= 7 ? "tomatoes, berries, peaches" : s >= 8 && s <= 10 ? "apples, pears, pumpkin" : "citrus, cabbage, root vegetables";
};

export default function Coach({ d, setData }: { d: Data; setData: Dispatch<SetStateAction<Data>> }) {
  const [time, setTime] = useState(25);
  const [energy, setEnergy] = useState(2);
  const [skip, setSkip] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [city, setCity] = useState("");
  const [sky, setSky] = useState("");
  const [review, setReview] = useState(["", "", ""]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  const note = (x: object) => setData(a => ({ ...a, log: [{ id: uid(), date: today(), ...x }, ...a.log].slice(0, 2000) }));
  const settings = (x: Partial<Data["settings"]>) => setData(a => ({ ...a, settings: { ...a.settings, ...x } }));
  const addTask = (title: string) => setData(a => ({ ...a, tasks: [{ id: uid(), title, area: "Personal", due: today(), time: "18:00", priority: "normal", repeat: "None", done: false, remind: true }, ...a.tasks] }));

  const low = energy === 1;
  const rank = { urgent: 0, high: 1, normal: 2, low: 3 };
  const due = d.tasks.filter(t => !t.done && t.due <= today()).sort((a, b) => rank[a.priority] - rank[b.priority] || a.due.localeCompare(b.due) || a.time.localeCompare(b.time));
  const findings = runAll(d).flatMap(r => r.findings).sort(byPriority);
  // Suggestions you liked move up; ones you skipped move down.
  const score = (a: Act) => d.log.filter(l => l.title === a.title).reduce((s, l) => s + (l.result === "Good" ? 2 : l.result === "Skipped" ? -1 : 0), 0);
  const options = ACTS.filter(a => a.min <= time && a.energy <= energy).sort((a, b) => score(b) - score(a));
  const act = options[skip % (options.length || 1)];
  const session = d.settings.session;
  const left = session ? Math.max(0, Math.ceil((session.end - now) / 1000)) : 0;
  const finish = (result: string) => { note({ title: session?.title, result }); settings({ session: undefined }); };
  const day = Math.floor(Date.now() / 86400000);
  const word = WORDS[day % WORDS.length];
  const todayLog = d.log.filter(l => l.date === today() && l.result);

  const weather = async () => {
    setSky("Loading…");
    try {
      const get = async (url: string) => { const r = await fetch(url); if (!r.ok) throw Error(); return r.json(); };
      let place = d.settings.city;
      if (city.trim()) {
        const hit = (await get(`https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(city.trim())}`)).results?.[0];
        if (!hit) return setSky("City not found.");
        place = { name: `${hit.name}, ${hit.country}`, lat: hit.latitude, lon: hit.longitude };
        settings({ city: place });
      }
      if (!place) return setSky("Type your city first.");
      const at = `latitude=${place.lat}&longitude=${place.lon}`;
      const [w, air] = await Promise.all([
        get(`https://api.open-meteo.com/v1/forecast?${at}&current=temperature_2m,apparent_temperature,precipitation`),
        get(`https://air-quality-api.open-meteo.com/v1/air-quality?${at}&current=us_aqi,pm2_5`),
      ]);
      const text = `${place.name} (${today()}): ${w.current.temperature_2m}°C (feels ${w.current.apparent_temperature}°C), rain ${w.current.precipitation} mm, air quality index ${air.current.us_aqi} (US), PM2.5 ${air.current.pm2_5}. Data: Open-Meteo.`;
      setSky(text);
      settings({ sky: text });
    } catch { setSky("Could not load. Check your internet."); }
  };

  const [news, setNews] = useState<{ title: string; summary: string }[]>([]);
  const [newsNote, setNewsNote] = useState("");
  const loadNews = async () => {
    setNewsNote("Loading…");
    try {
      // Native request: the feed cannot be read by an ordinary browser page.
      const r = await CapacitorHttp.get({ url: "https://news.un.org/feed/subscribe/en/news/all/rss.xml", responseType: "text" });
      const plain = (s?: string | null) => (new DOMParser().parseFromString(s || "", "text/html").body.textContent || "").trim();
      const items = Array.from(new DOMParser().parseFromString(r.data, "text/xml").querySelectorAll("item")).slice(0, 5)
        .map(i => ({ title: plain(i.querySelector("title")?.textContent), summary: plain(i.querySelector("description")?.textContent).slice(0, 200) }));
      setNews(items);
      setNewsNote(items.length ? "Source: UN News" : "No headlines received.");
    } catch { setNewsNote("Could not load news."); }
  };

  return <>
    <div className="card"><h3>Central Brain update</h3>
      <div className="actions">
        <button className="secondary" onClick={() => TextToSpeech.speak({ text: (due.length ? "Your tasks: " + due.slice(0, low ? 3 : 8).map(t => t.title).join(". ") : "No tasks due.") + ". " + sky, lang: "en-US" }).catch(() => alert("Voice is not available on this phone."))}>Read aloud</button>
        <button className="secondary" onClick={() => TextToSpeech.stop().catch(() => {})}>Stop</button>
      </div>
      {due.slice(0, low ? 3 : 8).map(t => <div className="list-row" key={t.id}><input type="checkbox" checked={t.done} onChange={() => setData(a => ({ ...a, tasks: toggleTask(a.tasks, t.id, true, uid()) }))} /> {t.priority} · {t.title} · {t.due < today() ? "overdue" : t.time}</div>)}
      {!due.length && <p className="muted">No tasks due.</p>}
      {!low && findings.slice(0, 5).map(f => <div className="list-row" key={f.id}>{f.title}: {f.detail}</div>)}
      {sky && <p>{sky}</p>}
    </div>

    <div className="card"><h3>What should I do now?</h3>
      {session ? <>
        <b>{session.title} · {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</b>
        <p>{session.steps}</p>
        <p>How did it go?</p>
        <div className="actions">{["Good", "Hard", "Stopped"].map(r => <button className="secondary" key={r} onClick={() => finish(r)}>{r}</button>)}</div>
      </> : <>
        <div className="actions">
          <select value={time} onChange={e => setTime(+e.target.value)}>{[5, 10, 15, 25].map(n => <option key={n} value={n}>{n} minutes</option>)}</select>
          <select value={energy} onChange={e => setEnergy(+e.target.value)}><option value={1}>Low energy</option><option value={2}>Normal energy</option></select>
        </div>
        {act ? <>
          <p><b>{act.title}</b> · {act.min} min</p>
          <div className="actions">
            <button className="primary" onClick={() => settings({ session: { title: act.title, steps: act.steps, end: Date.now() + act.min * 60000 } })}>Start</button>
            <button className="secondary" onClick={() => { setEnergy(1); setTime(10); setSkip(0); }}>Easier</button>
            <button className="secondary" onClick={() => setSkip(skip + 1)}>Another</button>
            <button className="secondary" onClick={() => { note({ title: act.title, result: "Skipped" }); setSkip(skip + 1); }}>Skip</button>
          </div>
        </> : <p>Nothing fits that. Try more time.</p>}
      </>}
    </div>

    <div className="card"><h3>Goal coach</h3>
      {d.goals.filter(g => Number(g.progress || 0) < 100).map(g => {
        const end = g.target ? toDateTime(g.target, "23:59") : null;
        const weeks = end ? Math.max(1, Math.ceil((end.getTime() - now) / 604800000)) : 8;
        return <div className="list-row" key={g.id}>{g.title}: about {Math.ceil((100 - Number(g.progress || 0)) / weeks)}% per week for {weeks} week(s){g.target && g.target < today() ? " (past target, choose a new date)" : ""} <button className="secondary" onClick={() => addTask(`One step: ${g.title}`)}>Add today's step</button></div>;
      })}
      {!d.goals.length && <p className="muted">Add a goal under Agents, Study & Career first.</p>}
      <p>International career step: {ROADMAP[Math.floor(day / 7) % ROADMAP.length]}</p>
      <button className="secondary" onClick={() => addTask(ROADMAP[Math.floor(day / 7) % ROADMAP.length])}>Add as task</button>
    </div>

    <div className="card"><h3>Learn today</h3><p><b>{word[0]}</b>: {word[1]}</p><p>{LESSONS[day % LESSONS.length]}</p></div>

    <div className="card"><h3>Surroundings</h3>
      <p className="muted">Tapping Update sends your city to Open-Meteo.</p>
      <div className="actions"><input placeholder={d.settings.city?.name || "Your city"} value={city} onChange={e => setCity(e.target.value)} /><button className="secondary" onClick={weather}>Update</button></div>
      <p>In season: {season(new Date(), d.settings.city)}</p>
      <button className="secondary" onClick={loadNews}>Latest UN news</button>
      <p className="muted">{newsNote}</p>
      {news.map(n => <div className="list-row" key={n.title}><b>{n.title}</b><br />{n.summary}</div>)}
      <p><a href="https://news.un.org" target="_blank" rel="noreferrer">UN News</a> · <a href="https://www.who.int/news" target="_blank" rel="noreferrer">WHO News</a></p>
    </div>

    <div className="card"><h3>Night report</h3>
      <p>{d.tasks.filter(t => t.completedOn === today()).length} tasks done. {todayLog.map(l => `${l.title}: ${l.result}`).join(", ") || "No activities yet."}</p>
    </div>

    <div className="card"><h3>Weekly review{new Date().getDay() === 0 ? " (today)" : ""}</h3>
      {["What worked?", "What didn't?", "What will you change?"].map((q, i) => <p key={q}>{q}<br /><input value={review[i]} onChange={e => setReview(review.map((v, j) => j === i ? e.target.value : v))} /></p>)}
      <button className="secondary" onClick={() => { if (review.some(v => v.trim())) { note({ review }); setReview(["", "", ""]); } }}>Save review</button>
      {d.log.filter(l => l.review && l.date >= addDays(today(), -28)).map(l => <div className="list-row" key={l.id}>{l.date}: {l.review.join(" · ")}</div>)}
    </div>
  </>;
}
