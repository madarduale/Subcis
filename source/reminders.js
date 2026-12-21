// Daily reminders. The phone (Chrome) wakes the app's service worker about once or twice a day
// (Periodic Background Sync); the worker then shows one notification. No server is used.
// The page keeps a small note for the worker in Cache Storage, since a worker can't read localStorage.
const STATE_CACHE = "reminders-state", STATE_URL = "./__reminders.json", TAG = "subcis-remind";

export async function writeReminderState(obj) {
  try { const c = await caches.open(STATE_CACHE); await c.put(STATE_URL, new Response(JSON.stringify(obj), { headers: { "content-type": "application/json" } })); } catch {}
}

export function initReminders({ $, t, store, hifzInfo }) {
  const defaults = { on: false, hifz: true, morning: true, evening: true };
  const cfg = () => ({ ...defaults, ...store.get("reminders", {}) });
  const canNotify = typeof Notification !== "undefined" && "serviceWorker" in navigator;
  let bg = "unknown"; // "ok" | "nobg" | "denied" | "nonotif"

  async function reg() { try { return await navigator.serviceWorker.ready; } catch { return null; } }
  async function sync() {
    const c = cfg(), info = hifzInfo() || {};
    await writeReminderState({
      on: c.on, kinds: { hifz: c.hifz, morning: c.morning, evening: c.evening }, doneDate: info.doneDate || null,
      title: t("nTitle"), hifz: info.sabaq ? t("nHifz", info.sabaq) : t("nHifzNoPlan"),
      morning: t("nMorning"), evening: t("nEvening"), updated: Date.now(),
    });
  }
  async function enableBg() {
    const r = await reg(); if (!r) return "nobg";
    if (!("periodicSync" in r)) return "nobg";
    try {
      const st = await navigator.permissions.query({ name: "periodic-background-sync" });
      if (st.state !== "granted") return "nobg";
      await r.periodicSync.register(TAG, { minInterval: 12 * 60 * 60 * 1000 });
      return "ok";
    } catch { return "nobg"; }
  }
  async function disableBg() { const r = await reg(); try { await r?.periodicSync?.unregister(TAG); } catch {} }

  function render() {
    const c = cfg();
    $("rmToggle").textContent = t(c.on ? "rmOff" : "rmOn");
    $("rmToggle").classList.toggle("primary", !c.on); $("rmToggle").classList.toggle("ic-bell", !c.on); $("rmToggle").classList.toggle("ic-belloff", c.on);
    for (const k of ["hifz", "morning", "evening"]) { $("rm_" + k).checked = c[k]; $("rm_" + k).disabled = !c.on; }
    $("rmKinds").classList.toggle("off", !c.on); $("rmTest").classList.toggle("hidden", !c.on);
    const s = !canNotify ? "rmStNoNotif" : !c.on ? "rmStOff" : bg === "denied" ? "rmStDenied" : bg === "nobg" ? "rmStNoBg" : bg === "ok" ? "rmStOn" : "";
    $("rmStatus").textContent = s ? t(s) : ""; $("rmStatus").className = "rmStatus " + (bg === "ok" && c.on ? "good" : c.on && s ? "warn" : "");
    $("rmCard").classList.toggle("on", c.on);
  }
  async function turnOn() {
    if (!canNotify) { bg = "nonotif"; render(); return; }
    let p = Notification.permission;
    if (p === "default") { try { p = await Notification.requestPermission(); } catch { p = "denied"; } }
    if (p !== "granted") { store.set("reminders", { ...cfg(), on: false }); bg = "denied"; render(); $("rmStatus").textContent = t("rmStDenied"); $("rmStatus").className = "rmStatus warn"; return; }
    store.set("reminders", { ...cfg(), on: true }); await sync();
    bg = await enableBg(); render();
  }
  async function turnOff() { store.set("reminders", { ...cfg(), on: false }); await disableBg(); await sync(); bg = "unknown"; render(); }

  $("rmToggle").addEventListener("click", () => (cfg().on ? turnOff() : turnOn()));
  for (const k of ["hifz", "morning", "evening"]) $("rm_" + k).addEventListener("change", (e) => { store.set("reminders", { ...cfg(), [k]: e.target.checked }); sync(); });
  $("rmTest").addEventListener("click", async () => {
    const r = await reg(); const info = hifzInfo() || {};
    try { await r.showNotification(t("nTitle"), { body: info.sabaq ? t("nHifz", info.sabaq) : t("rmTestBody"), icon: "icon-192.png", badge: "icon-192.png", tag: "subcis-test", data: { go: "hifz" } }); }
    catch { $("rmStatus").textContent = t("rmStDenied"); $("rmStatus").className = "rmStatus warn"; }
  });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") sync(); });

  // On start: if reminders were on, check they still are (permission can be taken back in phone settings).
  (async () => {
    const c = cfg();
    if (c.on && canNotify) { bg = Notification.permission !== "granted" ? "denied" : await enableBg(); }
    render(); sync();
  })();
  return { refresh() { render(); sync(); } };
}
