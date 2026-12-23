import { $, el, icon, safeUrl, store } from "./common.js";
import { enabled, firebase } from "./firebase.js";
import { T } from "./i18n.js";

/* اسم عدّاد التحميلات: لا تغيّره بعد النشر */
const SPACE = "app-waha-store";
const API = "https://abacus.jasoncameron.dev";
const NEW_DAYS = 30;

let lang = store.get("lang") === "en" ? "en" : "ar";
let theme = store.get("theme") || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
let APPS = [], tab = "everything", os = "", loadFailed = false;
const counts = {};
const t = k => T[lang][k];
const desc = a => (lang === "en" && a.descEn) || a.desc || "";
const isNew = a => a.added && Date.now() - Date.parse(a.added) < NEW_DAYS * 864e5;

/* ---------- العدّاد ---------- */
const label = id => `⬇ ${id in counts ? counts[id].toLocaleString("en") : "…"} ${t("downloads")}`;
const counter = a => { const s = el("span", { className:"mute", textContent:label(a.id) }); s.dataset.count = a.id; return s; };
function setCount(id, n) {
  counts[id] = n;
  document.querySelectorAll(`[data-count="${id}"]`).forEach(s => s.textContent = label(id));
  renderTop();
}
async function count(action, id) {
  try {
    const r = await fetch(`${API}/${action}/${SPACE}/${id}`, { keepalive:true });
    if (r.status === 404) return setCount(id, 0);
    if (r.status === 429) { if (action === "get") setTimeout(() => count("get", id), 11000); return; }
    if (r.ok) setCount(id, (await r.json()).value);
  } catch {}
}

/* ---------- التقييم بالنجوم (دون Firebase) ---------- */
async function starCount(action, id, n) {
  const r = await fetch(`${API}/${action}/${SPACE}/${id}.star${n}`, { keepalive:true });
  if (r.status === 404) return 0;
  if (!r.ok) throw new Error(r.status);
  return (await r.json()).value;
}
async function showStars(a, box) {
  const title = el("h3", { textContent:t("rate") }), status = el("p", { className:"mute" });
  let mine = Number(store.get("rated-" + a.id)) || 0, votes = null;
  const buttons = [1, 2, 3, 4, 5].map(n => el("button", { type:"button", className:"star", textContent:"★", ariaLabel:`${n} ${t("stars")}` }));
  const draw = () => {
    buttons.forEach((b, i) => { b.disabled = mine > 0; b.setAttribute("aria-pressed", i < mine); });
    const total = votes ? votes.reduce((x, y) => x + y, 0) : 0;
    title.textContent = total ? `${t("rate")} — ★ ${(votes.reduce((sum, v, i) => sum + v * (i + 1), 0) / total).toFixed(1)} (${total} ${t("votes")})` : t("rate");
    if (mine) status.textContent = t("rated");
  };
  buttons.forEach((b, i) => b.onclick = async () => {
    buttons.forEach(x => x.disabled = true);
    try {
      const value = await starCount("hit", a.id, i + 1);
      mine = i + 1; store.set("rated-" + a.id, mine);
      if (votes) votes[i] = value;
    } catch { status.textContent = t("failed"); }
    draw();
  });
  box.append(title, el("div", { className:"row", dir:"ltr" }, ...buttons), status);
  draw();
  try { votes = await Promise.all([1, 2, 3, 4, 5].map(n => starCount("get", a.id, n))); draw(); } catch {}
}

/* ---------- القوائم ---------- */
function card(a) {
  return el("button", { className:"app", onclick:() => { location.hash = "app=" + a.id; } },
    icon(a),
    el("div", { className:"info" },
      el("b", { textContent:a.name }, isNew(a) ? el("span", { className:"badge", textContent:t("isNew") }) : null),
      el("span", { className:"mute", textContent:desc(a) }), counter(a)));
}
function fill(section, list) {
  $(section).querySelector(".strip").replaceChildren(...list.map(card));
  $(section).hidden = !list.length;
}
const filtering = () => $("q").value.trim() || tab !== "everything" || os;
function renderTop() {
  fill("top", filtering() ? [] : APPS.filter(a => counts[a.id] > 0).sort((a, b) => counts[b.id] - counts[a.id]).slice(0, 5));
}
function chips(box, items, current, pick) {
  $(box).replaceChildren(...items.map(([value, text]) => {
    const b = el("button", { textContent:text, onclick:() => { pick(value); render(); } });
    b.setAttribute("aria-pressed", value === current);
    return b;
  }));
}
function render() {
  const q = $("q").value.trim().toLowerCase();
  const found = APPS.filter(a => (tab === "everything" || a.type === tab) && (!os || (a.os || []).includes(os))
    && `${a.name} ${a.desc} ${a.descEn}`.toLowerCase().includes(q));
  $("list").replaceChildren(...found.map(card));
  $("empty").hidden = found.length > 0;
  $("empty").textContent = t(loadFailed ? "loadError" : APPS.length ? "empty" : "noApps");
  chips("tabs", [["everything", t("everything")], ["apps", t("apps")], ["games", t("games")]], tab, v => tab = v);
  chips("platforms", [["", t("anyOs")], ...[...new Set(APPS.flatMap(a => a.os || []))].map(o => [o, o])], os, v => os = v);
  fill("recent", filtering() ? [] : APPS.filter(isNew).sort((a, b) => b.added.localeCompare(a.added)).slice(0, 5));
  renderTop();
}
function applyPrefs() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  document.documentElement.dataset.theme = theme;
  document.querySelector("meta[name=theme-color]").content = theme === "light" ? "#f5f6f9" : "#0a0a0d";
  document.querySelectorAll("[data-t]").forEach(e => e.textContent = t(e.dataset.t));
  $("q").placeholder = t("search"); $("q").setAttribute("aria-label", t("search"));
  $("lang").textContent = lang === "ar" ? "English" : "العربية";
  $("theme").textContent = t(theme === "light" ? "dark" : "light");
}

/* ---------- التفاصيل والمشاركة ---------- */
async function share(a, button) {
  const url = location.href;
  try {
    if (navigator.share) await navigator.share({ title:a.name, url });
    else { await navigator.clipboard.writeText(url); button.textContent = t("copied"); }
  } catch (e) { if (e.name !== "AbortError") prompt(t("share"), url); }
}
async function copyLink(a, button) {
  const url = new URL(a.link, location.href).href;
  try { await navigator.clipboard.writeText(url); button.textContent = t("copied"); setTimeout(() => button.textContent = t("copy"), 2000); }
  catch { prompt(t("copy"), url); }
}
const closeBtn = () => el("button", { type:"button", textContent:t("close"), onclick:() => $("box").close() });
function shots(a) {
  const title = el("h3", { textContent:t("shots"), hidden:true });
  const row = el("div", { className:"shots" }, ...(a.shots || []).filter(safeUrl).map(src => {
    const img = el("img", { src, alt:a.name });
    img.onload = () => title.hidden = false;
    img.onerror = () => img.remove();
    return img;
  }));
  return el("div", {}, title, row);
}
function extras(a) {
  const apk = /\.apk($|\?)/i.test(a.link || "");
  return el("div", {},
    apk ? el("details", {}, el("summary", { textContent:t("install_how") }),
      el("ol", {}, ...["s1","s2","s3","s4"].map(k => el("li", { textContent:t(k) })))) : null,
    a.sha256 ? el("details", {}, el("summary", { textContent:t("sha") }),
      el("code", { className:"hash", dir:"ltr", textContent:a.sha256 }),
      el("p", { className:"mute", textContent:t("shaHelp") })) : null);
}
function details(a) {
  const meta = [t(a.type), (a.os || []).join(" · "), a.version && `${t("version")} ${a.version}`, a.size && `${t("size")} ${a.size}`].filter(Boolean).join(" — ");
  const shareBtn = el("button", { textContent:t("share") });
  shareBtn.onclick = () => share(a, shareBtn);
  const reviews = el("div");
  const copyBtn = el("button", { textContent:t("copy") });
  copyBtn.onclick = () => copyLink(a, copyBtn);
  $("box").replaceChildren(
    el("div", { className:"row" }, icon(a), el("div", { className:"grow" }, el("h2", { textContent:a.name }), el("p", { className:"mute", textContent:meta }))),
    el("p", { textContent:desc(a) }),
    shots(a),
    counter(a),
    el("div", { className:"row" },
      safeUrl(a.link) ? el("a", { className:"btn primary", textContent:t("download"), href:a.link, target:"_blank", rel:"noopener", onclick:() => count("hit", a.id) }) : null,
      safeUrl(a.link) ? copyBtn : null, shareBtn, closeBtn()),
    extras(a),
    reviews);
  if (!$("box").open) $("box").showModal();
  if (enabled) showReviews(a, reviews).catch(() => {});
  else showStars(a, reviews);
}
function route() {
  const id = new URLSearchParams(location.hash.slice(1)).get("app");
  const a = APPS.find(x => x.id === id);
  if (a) details(a); else if ($("box").open) $("box").close();
}

/* ---------- Firebase: التقييمات والطلبات ---------- */
async function signedIn() {
  const f = await firebase();
  await f.au.authStateReady();
  if (!f.au.currentUser) await f.auth.signInAnonymously(f.au);
  return f;
}
function sendForm(fields, save) {
  const status = el("p", { className:"mute" });
  const btn = el("button", { className:"primary", textContent:t("send") });
  const form = el("form", {}, ...fields, btn, status);
  form.onsubmit = async e => {
    e.preventDefault(); btn.disabled = true;
    try { await save(); status.textContent = t("thanks"); }
    catch { status.textContent = t("failed"); }
    btn.disabled = false;
  };
  return form;
}
async function showReviews(a, box) {
  const f = await firebase(), { db } = f;
  const list = el("div"), title = el("h3", { textContent:t("reviews") });
  const stars = el("select", {}, ...[5, 4, 3, 2, 1].map(n => el("option", { value:n, textContent:"★".repeat(n) })));
  const name = el("input", { placeholder:t("name"), required:true, maxLength:30 });
  const text = el("textarea", { placeholder:t("comment"), maxLength:500 });
  const load = async () => {
    const snap = await db.getDocs(db.query(db.collection(f.store, "ratings", a.id, "items"), db.orderBy("at", "desc"), db.limit(100)));
    const all = snap.docs.map(d => d.data());
    title.textContent = all.length ? `${t("reviews")} — ★ ${(all.reduce((s, r) => s + r.stars, 0) / all.length).toFixed(1)} (${all.length})` : t("reviews");
    list.replaceChildren(...(all.length ? all.map(r => el("div", { className:"item" },
      el("b", { textContent:`${r.name} ${"★".repeat(r.stars)}` }), el("p", { textContent:r.text })))
      : [el("p", { className:"mute", textContent:t("noReviews") })]));
  };
  const form = sendForm([name, stars, text], async () => {
    const { au } = await signedIn();
    await db.setDoc(db.doc(f.store, "ratings", a.id, "items", au.currentUser.uid),
      { stars:Number(stars.value), name:name.value.trim(), text:text.value.trim(), at:db.serverTimestamp() });
    await load();
  });
  box.append(title, form, list);
  await load();
}
function requestDialog() {
  const name = el("input", { placeholder:t("appName"), required:true, maxLength:60 });
  const notes = el("textarea", { placeholder:t("notes"), maxLength:500 });
  const form = sendForm([name, notes], async () => {
    const f = await signedIn();
    await f.db.addDoc(f.db.collection(f.store, "requests"), { name:name.value.trim(), notes:notes.value.trim(), at:f.db.serverTimestamp() });
    form.reset();
  });
  $("box").replaceChildren(el("h2", { textContent:t("request") }), form, el("div", { className:"row" }, closeBtn()));
  $("box").showModal();
}

/* ---------- تعليقات الموقع ---------- */
async function showFeedback() {
  if (!enabled) return $("fbForm").replaceChildren(el("p", { className:"mute", textContent:t("fbOff") }));
  const name = el("input", { placeholder:t("name"), required:true, maxLength:30 });
  const text = el("textarea", { placeholder:t("fbText"), required:true, maxLength:500, rows:3 });
  let load = async () => {};
  const form = sendForm([name, text], async () => {
    const f = await signedIn();
    await f.db.addDoc(f.db.collection(f.store, "comments"), { name:name.value.trim(), text:text.value.trim(), at:f.db.serverTimestamp() });
    text.value = "";
    load().catch(() => {});
  });
  $("fbForm").replaceChildren(form);
  const f = await firebase();
  load = async () => {
    const snap = await f.db.getDocs(f.db.query(f.db.collection(f.store, "comments"), f.db.orderBy("at", "desc"), f.db.limit(50)));
    $("fbList").replaceChildren(...snap.docs.map(d => el("div", { className:"item" },
      el("b", { textContent:d.data().name }), el("p", { textContent:d.data().text }))));
  };
  await load();
}

/* ---------- التشغيل ---------- */
async function loadApps() {
  if (enabled) {
    try {
      const f = await firebase();
      const snap = await f.db.getDocs(f.db.collection(f.store, "apps"));
      if (!snap.empty) return snap.docs.map(d => ({ ...d.data(), id:d.id }));
    } catch (e) { console.warn(e); }
  }
  const r = await fetch("apps.json", { cache:"no-cache" });
  if (!r.ok) throw new Error(r.status);
  return r.json();
}
$("q").oninput = render;
$("lang").onclick = () => { lang = lang === "ar" ? "en" : "ar"; store.set("lang", lang); applyPrefs(); render(); showFeedback().catch(() => {}); };
$("theme").onclick = () => { theme = theme === "light" ? "dark" : "light"; store.set("theme", theme); applyPrefs(); };
$("ask").hidden = !enabled;
$("ask").onclick = requestDialog;
$("box").onclose = () => { if (location.hash) history.replaceState(null, "", location.pathname + location.search); };
addEventListener("hashchange", route);
let deferred;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; $("install").hidden = false; });
$("install").onclick = async () => { await deferred.prompt(); $("install").hidden = true; };
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

applyPrefs();
showFeedback().catch(() => {});
try { APPS = await loadApps(); } catch { loadFailed = true; }
render(); route();
for (const a of APPS) count("get", a.id);
