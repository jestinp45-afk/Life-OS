import { useEffect, useState } from "react";
import App from "./App";
import { initAuth } from "./auth";
import { awayWasExpected, clearData, hasVault, unlock } from "./storage";

const LOCK_AFTER_MS = 60000;
const PICKER_LOCK_AFTER_MS = 300000;

export default function Lock() {
  const [open, setOpen] = useState(false);
  const [pass, setPass] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const creating = !hasVault();

  useEffect(() => {
    let hidden = 0;
    // Reloading drops the key and the decrypted data from memory.
    const onVisibility = () => {
      if (document.visibilityState === "hidden") hidden = Date.now();
      else if (hidden && Date.now() - hidden > (awayWasExpected(hidden) ? PICKER_LOCK_AFTER_MS : LOCK_AFTER_MS)) window.location.reload();
    };
    const onSave = (e: Event) => setSaveFailed(!(e as CustomEvent<boolean>).detail);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("lifeos-save", onSave);
    return () => { document.removeEventListener("visibilitychange", onVisibility); window.removeEventListener("lifeos-save", onSave); };
  }, []);

  if (open) return <>
    {saveFailed && <div role="alert" style={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 50, background: "#8b2e24", color: "#fff", padding: 12 }}>Your latest changes are NOT saved. Export a backup now, then remove large document notes.</div>}
    <App />
  </>;

  const submit = async (e: { preventDefault(): void }) => {
    e.preventDefault();
    if (creating && pass.length < 12) return setError("Use at least 12 characters.");
    if (creating && pass !== again) return setError("The passphrases do not match.");
    setBusy(true); setError("");
    try { await unlock(pass); initAuth(); setPass(""); setAgain(""); setOpen(true); }
    catch { setError(creating ? "Could not create the vault. Your old data was not changed." : "Wrong passphrase, or the data is damaged."); }
    setBusy(false);
  };
  const field = { padding: 12, borderRadius: 8, border: "1px solid #29443a", fontSize: 16 };

  return (
    <form onSubmit={submit} style={{ display: "grid", gap: 12, maxWidth: 340, margin: "20vh auto", padding: 16 }}>
      <h2>{creating ? "Create your passphrase" : "Unlock LIFE OS"}</h2>
      {creating && <p>A few unrelated words work well. If you forget it, your data cannot be recovered.</p>}
      <input type="password" placeholder="Passphrase" value={pass} onChange={e => setPass(e.target.value)} style={field} />
      {creating && <input type="password" placeholder="Repeat passphrase" value={again} onChange={e => setAgain(e.target.value)} style={field} />}
      <button className="primary" disabled={busy}>{busy ? "Working…" : creating ? "Encrypt my data" : "Unlock"}</button>
      {error && <p role="alert">{error}</p>}
      {!creating && <button type="button" className="danger" onClick={() => { if (confirm("Permanently delete all data on this device?")) clearData(); }}>Forgot passphrase: erase data</button>}
    </form>
  );
}
