(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const API = (window.RSVP_API || "").replace(/\/$/, "");

  /* ---------- Umschlag öffnen ---------- */
  const screen = document.getElementById("envelopeScreen");
  const envelope = document.getElementById("envelope");
  let opened = false;

  function openEnvelope() {
    if (opened) return;
    opened = true;
    screen.classList.add("open");
    document.body.classList.remove("locked");
    burst(16);
    setTimeout(() => screen.remove(), reduceMotion ? 0 : 1800);
  }

  // Wer direkt auf einen Abschnitt verlinkt wird (z. B. #rsvp), sieht den Umschlag nicht.
  if (location.hash && location.hash.length > 1) {
    screen.remove();
    opened = true;
  } else {
    document.body.classList.add("locked");
    envelope.addEventListener("click", openEnvelope);
  }

  /* ---------- Fallende Blütenblätter ---------- */
  const petalBox = document.getElementById("petals");
  function heart() {
    if (reduceMotion) return;
    const el = document.createElement("span");
    el.className = "petal" + (Math.random() > 0.65 ? " petal--white" : "");
    const size = 0.6 + Math.random() * 0.8;
    el.style.left = Math.random() * 100 + "vw";
    el.style.width = 14 * size + "px";
    el.style.height = 18 * size + "px";
    el.style.animationDuration = 9 + Math.random() * 8 + "s";
    el.style.setProperty("--sway", (20 + Math.random() * 50) * (Math.random() > 0.5 ? 1 : -1) + "px");
    el.style.setProperty("--spin", (Math.random() * 540 - 270) + "deg");
    petalBox.appendChild(el);
    el.addEventListener("animationend", () => el.remove());
  }
  function burst(n) { for (let i = 0; i < n; i++) setTimeout(heart, i * 120); }
  setInterval(() => { if (!document.hidden && petalBox.childElementCount < 14) heart(); }, 1800);

  /* ---------- Countdown ---------- */
  const cd = document.getElementById("countdown");
  const target = new Date(cd.dataset.date).getTime();
  const units = Object.fromEntries([...cd.querySelectorAll("[data-unit]")].map((el) => [el.dataset.unit, el]));
  function tick() {
    let diff = Math.max(0, target - Date.now());
    if (diff === 0) {
      cd.innerHTML = '<p class="hero-date" style="grid-column:1/-1;margin:0">Heute ist der große Tag! 💍</p>';
      return clearInterval(timer);
    }
    const d = Math.floor(diff / 864e5); diff -= d * 864e5;
    const h = Math.floor(diff / 36e5); diff -= h * 36e5;
    const m = Math.floor(diff / 6e4); diff -= m * 6e4;
    const s = Math.floor(diff / 1e3);
    units.days.textContent = d;
    units.hours.textContent = String(h).padStart(2, "0");
    units.minutes.textContent = String(m).padStart(2, "0");
    units.seconds.textContent = String(s).padStart(2, "0");
  }
  const timer = setInterval(tick, 1000);
  tick();

  /* ---------- Sanftes Einblenden ---------- */
  const revealEls = document.querySelectorAll(".section, .footer");
  if ("IntersectionObserver" in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("visible"); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    revealEls.forEach((el) => { el.classList.add("reveal"); io.observe(el); });
  }

  /* ---------- Kalender ---------- */
  const EVENT = {
    title: "Hochzeit Annika & Kevin",
    start: "20270703T130000Z", // 15:00 Uhr deutscher Zeit
    end: "20270704T000000Z",
    location: "Dorfstraße 56, 21640 Neuenkirchen (Altes Land)",
    details: "Wir freuen uns auf euch! " + location.origin + location.pathname,
  };
  document.getElementById("gcalBtn").href =
    "https://calendar.google.com/calendar/render?action=TEMPLATE" +
    "&text=" + encodeURIComponent(EVENT.title) +
    "&dates=" + EVENT.start + "/" + EVENT.end +
    "&location=" + encodeURIComponent(EVENT.location) +
    "&details=" + encodeURIComponent(EVENT.details);
  document.getElementById("icsBtn").addEventListener("click", () => {
    const esc = (s) => s.replace(/[,;\\]/g, (c) => "\\" + c);
    const ics = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Annika und Kevin//Hochzeit//DE", "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      "UID:hochzeit-annika-kevin-20270703@einladung",
      "DTSTAMP:" + new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, ""),
      "DTSTART:" + EVENT.start, "DTEND:" + EVENT.end,
      "SUMMARY:" + esc(EVENT.title),
      "LOCATION:" + esc(EVENT.location),
      "DESCRIPTION:" + esc(EVENT.details),
      "BEGIN:VALARM", "TRIGGER:-P7D", "ACTION:DISPLAY", "DESCRIPTION:" + esc(EVENT.title) + " in einer Woche", "END:VALARM",
      "END:VEVENT", "END:VCALENDAR",
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "hochzeit-annika-kevin.ics" });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  /* ---------- Zusage ---------- */
  const form = document.getElementById("rsvpForm");
  const errorBox = document.getElementById("formError");
  const submitBtn = document.getElementById("submitBtn");
  const thanks = document.getElementById("thanks");

  const companions = document.getElementById("companions");
  const companionList = document.getElementById("companionList");
  let companionCount = 0;

  function addCompanion() {
    companionCount++;
    const row = document.createElement("div");
    row.className = "companion";
    const id = "companion-" + companionCount;
    row.innerHTML = `
      <label for="${id}">Begleitperson</label>
      <input id="${id}" type="text" maxlength="150" placeholder="Vor- und Nachname" autocomplete="off">
      <button type="button" class="companion__remove" aria-label="Begleitperson entfernen">×</button>`;
    row.querySelector(".companion__remove").addEventListener("click", () => row.remove());
    companionList.appendChild(row);
    row.querySelector("input").focus();
  }
  document.getElementById("addPerson").addEventListener("click", addCompanion);

  form.querySelectorAll('input[name="attending"]').forEach((r) =>
    r.addEventListener("change", () => {
      companions.hidden = form.querySelector('input[name="attending"]:checked').value !== "yes";
      form.querySelector(".choice").classList.remove("invalid");
      if (r.value === "yes" && r.checked) burst(8);
    })
  );

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorBox.hidden = true;
    form.querySelectorAll(".invalid").forEach((el) => el.classList.remove("invalid"));
    const data = Object.fromEntries(new FormData(form).entries());
    data.name = (data.name || "").trim();

    if (data.name.length < 2) {
      document.getElementById("name").closest(".field").classList.add("invalid");
      document.getElementById("name").focus();
      errorBox.textContent = "Bitte gib deinen Namen an.";
      errorBox.hidden = false;
      return;
    }
    if (!data.attending) {
      form.querySelector(".choice").classList.add("invalid");
      errorBox.textContent = "Bitte sag uns, ob du kommst.";
      errorBox.hidden = false;
      return;
    }

    data.companions = data.attending === "yes"
      ? [...companionList.querySelectorAll("input")].map((i) => i.value.trim()).filter(Boolean)
      : [];

    submitBtn.disabled = true;
    submitBtn.textContent = "Wird gesendet …";
    try {
      const res = await fetch(API + "/rsvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || "Das hat leider nicht geklappt.");

      const yes = data.attending === "yes";
      const first = data.name.split(/\s+/)[0];
      document.getElementById("thanksTitle").textContent = yes ? `Juhu, ${first}!` : `Danke, ${first}!`;
      const others = data.companions.map((n) => n.split(/\s+/)[0]);
      document.getElementById("thanksText").textContent = yes
        ? (others.length
            ? `Wir freuen uns riesig, dass ihr mit uns feiert: du und ${others.length > 1 ? others.slice(0, -1).join(", ") + " und " + others[others.length - 1] : others[0]}!`
            : "Wir freuen uns riesig, dass du mit uns feierst!")
        : "Schade, dass du nicht dabei sein kannst. Wir denken an dich!";
      form.hidden = true;
      thanks.hidden = false;
      thanks.focus();
      if (yes) burst(24);
    } catch (err) {
      errorBox.textContent = err instanceof TypeError
        ? "Keine Verbindung. Bitte prüfe dein Internet und versuch es nochmal."
        : err.message;
      errorBox.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Antwort senden";
    }
  });

  document.getElementById("againBtn").addEventListener("click", () => {
    thanks.hidden = true;
    form.hidden = false;
    form.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  });
})();

// Navigationsleiste: aktiven Abschnitt markieren
(() => {
  const links = [...document.querySelectorAll(".tabbar a")];
  const map = new Map(links.map((a) => [a.getAttribute("href").slice(1), a]));
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      links.forEach((a) => a.classList.remove("is-active"));
      const a = map.get(e.target.id);
      if (a) a.classList.add("is-active");
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  map.forEach((_, id) => { const el = document.getElementById(id); if (el) io.observe(el); });
})();
