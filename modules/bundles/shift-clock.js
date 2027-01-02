"use strict";
window.ShiftClock = (() => {
  const zone = "Asia/Ho_Chi_Minh";
  const time = new Intl.DateTimeFormat("en-GB", {timeZone:zone, hourCycle:"h23", hour:"2-digit", minute:"2-digit", second:"2-digit"});
  const full = new Intl.DateTimeFormat("en-GB", {timeZone:zone, dateStyle:"short", timeStyle:"medium"});
  let origin = null;
  const now = () => origin === null ? Date.now() : origin + performance.now();
  function tick() {
    const vi = document.documentElement.lang === "vi";
    const label = vi ? "Giờ Việt Nam" : "Vietnam time";
    const source = origin === null ? (vi ? "giờ thiết bị" : "device clock") : "UTC+7";
    const value = now();
    for (const el of document.querySelectorAll("[data-vn-clock]")) {
      el.textContent = label + " · " + time.format(value) + " · " + source;
    }
    const wait = document.getElementById("elapsed");
    if (wait && !wait.hidden) {
      const seconds = Math.max(0, Math.floor((value - Number(wait.dataset.sent)) / 1000));
      wait.textContent = (vi ? "Đã chờ nhận " : "Awaiting receipt for ") +
        Math.floor(seconds/60) + (vi ? " phút " : " min ") + seconds%60 + (vi ? " giây" : " s");
    }
  }
  async function sync() {
    if (document.hidden || !/^https?:$/.test(location.protocol)) return;
    // Same-origin Date avoids relying on phone clock settings. Event times come from PostgreSQL.
    try {
      async function sample() {
        const start = performance.now();
        const res = await fetch("shift-clock.js?t="+Date.now(), {method:"HEAD",cache:"no-store",signal:AbortSignal.timeout(5000)});
        const end = performance.now();
        const date = Date.parse(res.headers.get("Date"));
        if (!res.ok || !Number.isFinite(date) || end-start>3000) return null;
        return {date, cached:Number(res.headers.get("Age"))>0, offset:date+500-(start+end)/2};
      }
      let reading = await sample();
      // Pages can serve cached files with a fresh Date. Check that the clock advances.
      if (reading?.cached) {
        await new Promise(resolve=>setTimeout(resolve,1300));
        const next = await sample();
        if (!next || next.date<=reading.date || Math.abs(next.offset-reading.offset)>1500) return;
        reading = next;
      }
      if (reading) {
        origin = reading.offset;
        tick();
      }
    } catch { /* File previews and offline sessions can use device time. */ }
  }
  tick();
  sync();
  setInterval(tick,1000);
  setInterval(sync,300000);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden){origin=null;tick();sync()}});
  return {tick, now, format:x=>full.format(new Date(x))};
})();
