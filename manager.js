const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null)); return e; };
const OS = ["Android", "Windows", "iOS", "Linux", "macOS"];
const DRAFT = "appwaha-admin-draft";
const BLOCK = /(<script type="application\/json" id="data">\n?)([\s\S]*?)(\n?<\/script>)/;
let apps = [], source = "", dirty = false, editing = null;

const ls = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} }
};
function toast(msg) {
  const t = $("toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.id); toast.id = setTimeout(() => t.hidden = true, 2500);
}
function setDirty(v) {
  dirty = v;
  $("dirty").textContent = v ? "● توجد تعديلات لم تُحمَّل بعد" : "";
  if (v) ls.set(DRAFT, JSON.stringify({ apps, source }));
}
addEventListener("beforeunload", e => { if (dirty) e.preventDefault(); });

/* ---------- الثيم ---------- */
const root = document.documentElement;
root.dataset.theme = ls.get("admin-theme") || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
$("theme").onclick = () => { root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light"; ls.set("admin-theme", root.dataset.theme); };

/* ---------- بدء ---------- */
function begin(list, html) {
  apps = list; source = html; $("start").hidden = true; $("main").hidden = false; render();
}
$("openFile").onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  const text = await f.text();
  const isJson = /\.json$/i.test(f.name);
  const m = isJson ? [0, 0, text] : text.match(BLOCK);   /* يقبل apps.json، أو index.html القديم المدمج */
  if (!m) return alert("لم أجد قائمة التطبيقات في هذا الملف. اختر apps.json.");
  try { const list = JSON.parse(m[2]); if (!Array.isArray(list)) throw 0; begin(list, isJson ? "" : text); setDirty(false); }
  catch { alert("قائمة التطبيقات في الملف فيها خطأ كتابي (فاصلة أو علامة تنصيص)."); }
};
$("fresh").onclick = () => begin([], "");
const saved = ls.get(DRAFT);
if (saved) $("resume").hidden = false;
$("resume").onclick = () => { try { const d = JSON.parse(saved); begin(d.apps, d.source); setDirty(true); } catch { alert("المسودة تالفة."); } };
$("discard").onclick = () => { if (confirm("تجاهل المسودة والعودة للبداية؟")) { ls.del(DRAFT); dirty = false; location.reload(); } };

/* ---------- العرض ---------- */
const hue = s => [...s].reduce((a, c) => a + c.charCodeAt(0), 0) * 7 % 360;
function iconBox(a, size) {
  const d = el("div", { className: "icon", textContent: (a.name || "?")[0] });
  d.style.background = `hsl(${hue(a.name || "?")} 55% 45%)`;
  if (size) d.style.cssText += `;width:${size}px;height:${size}px`;
  if (a.icon && /^(data:image\/|https?:)/i.test(a.icon)) {
    const img = el("img", { alt: "", src: a.icon });
    img.onload = () => d.replaceChildren(img); img.onerror = () => {};
  }
  return d;
}
function render() {
  const n = (f) => apps.filter(f).length;
  $("stats").replaceChildren(...[["كل التطبيقات", apps.length], ["تطبيقات", n(a => a.type === "apps")], ["ألعاب", n(a => a.type === "games")],
    ["أندرويد", n(a => (a.os || []).includes("Android"))], ["ويندوز", n(a => (a.os || []).includes("Windows"))]]
    .map(([l, v]) => el("div", { className: "stat" }, el("b", { textContent: v }), el("span", { className: "mute", textContent: l }))));
  const all = [...new Set(apps.flatMap(a => a.os || []))];
  const cur = $("fos").value;
  $("fos").replaceChildren(el("option", { value: "", textContent: "كل الأنظمة" }), ...all.map(o => el("option", { value: o, textContent: o })));
  $("fos").value = all.includes(cur) ? cur : "";

  const q = $("q").value.trim().toLowerCase(), ft = $("ftype").value, fo = $("fos").value;
  const rows = apps.map((a, i) => [a, i]).filter(([a]) => (!ft || a.type === ft) && (!fo || (a.os || []).includes(fo))
    && `${a.name} ${a.desc} ${a.descEn} ${a.id}`.toLowerCase().includes(q));
  $("list").replaceChildren(...(rows.length ? rows.map(([a, i]) => el("div", { className: "item" },
    iconBox(a),
    el("div", { className: "info" }, el("b", { textContent: a.name }),
      el("span", { className: "mute", textContent: a.desc || "" }),
      el("span", {}, el("span", { className: "tag", textContent: a.type === "games" ? "لعبة" : "تطبيق" }), ...(a.os || []).map(o => el("span", { className: "tag", textContent: o })))),
    el("button", { textContent: "تعديل", onclick: () => openForm(i) }),
    el("button", { textContent: "نسخ", title: "نسخ كنموذج لتطبيق جديد", onclick: () => openForm(-1, { ...a, id: "", name: a.name + " (نسخة)" }) }),
    el("button", { className: "danger", textContent: "حذف", onclick: () => { if (confirm(`حذف «${a.name}»؟`)) { apps.splice(i, 1); setDirty(true); render(); } } })))
    : [el("p", { className: "mute", textContent: apps.length ? "لا توجد نتائج" : "لا توجد تطبيقات بعد. اضغط «تطبيق جديد»." })]));
}
["q", "ftype", "fos"].forEach(id => $(id).oninput = render);

/* ---------- النموذج ---------- */
const form = $("form"), f = n => form.elements[n];
$("oschecks").replaceChildren(...OS.map(o => el("label", {}, el("input", { type: "checkbox", value: o }), o)));
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
function openForm(i, preset) {
  editing = i;
  const a = preset || apps[i] || { type: "apps", os: ["Android"], added: new Date().toISOString().slice(0, 10) };
  $("dtitle").textContent = i >= 0 ? "تعديل: " + a.name : "تطبيق جديد";
  form.reset();
  for (const k of ["name", "id", "type", "added", "desc", "descEn", "link", "version", "size", "sha256", "icon"]) f(k).value = a[k] || "";
  f("shots").value = (a.shots || []).join("\n");
  document.querySelectorAll("#oschecks input").forEach(c => c.checked = (a.os || []).includes(c.value));
  f("id").dataset.touched = i >= 0 ? "1" : "";
  $("err").textContent = ""; $("apkStatus").textContent = ""; previewIcon();
  $("dlg").showModal();
}
$("add").onclick = () => openForm(-1);
$("cancel").onclick = () => $("dlg").close();
f("name").oninput = () => { if (!f("id").dataset.touched) f("id").value = slug(f("name").value); };
f("id").oninput = () => f("id").dataset.touched = "1";
function previewIcon() { $("iconPrev").replaceWith(Object.assign(iconBox({ name: f("name").value || "?", icon: f("icon").value }), { id: "iconPrev" })); }
f("icon").oninput = previewIcon;

$("pickIcon").onchange = async e => {
  const file = e.target.files[0]; if (!file) return;
  try {
    const bmp = await createImageBitmap(file), S = 192, c = el("canvas", { width: S, height: S }), x = c.getContext("2d");
    const k = Math.max(S / bmp.width, S / bmp.height);
    x.drawImage(bmp, (S - bmp.width * k) / 2, (S - bmp.height * k) / 2, bmp.width * k, bmp.height * k);
    f("icon").value = c.toDataURL("image/webp", 0.88); previewIcon();
  } catch { $("err").textContent = "تعذّرت قراءة الصورة."; }
  e.target.value = "";
};
const fmtSize = b => b >= 1e9 ? (b / 1e9).toFixed(1) + " GB" : b >= 1e6 ? Math.round(b / 1e6) + " MB" : Math.max(1, Math.round(b / 1e3)) + " KB";
$("pickApk").onchange = async e => {
  const file = e.target.files[0]; if (!file) return;
  $("apkStatus").textContent = "جارٍ الحساب…";
  try {
    const hash = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
    f("sha256").value = [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, "0")).join("");
    f("size").value = fmtSize(file.size);
    if (!f("link").value) f("link").value = file.name.replace(/[^\w.\-]+/g, "_");
    $("apkStatus").textContent = "تم حساب البصمة والحجم. ارفع الملف إلى الموقع باسم: " + f("link").value;
  } catch { $("apkStatus").textContent = "تعذّر قراءة الملف (قد يكون كبيراً جداً)."; }
  e.target.value = "";
};

form.onsubmit = ev => {
  if (ev.submitter && ev.submitter.value !== "save") return;
  ev.preventDefault();
  const v = n => f(n).value.trim();
  const id = v("id");
  const clash = apps.findIndex((a, i) => a.id === id && i !== editing);
  if (clash >= 0) return $("err").textContent = "هذا المعرّف مستخدم لتطبيق آخر.";
  if (/^(javascript|vbscript):/i.test(v("link").replace(/[\u0000-\u0020]/g, ""))) return $("err").textContent = "رابط غير مسموح.";
  const old = editing >= 0 ? apps[editing] : {};
  const a = { ...old, id, name: v("name"), type: v("type"), os: [...document.querySelectorAll("#oschecks input:checked")].map(c => c.value),
    desc: v("desc"), descEn: v("descEn"), link: v("link"), icon: v("icon"), version: v("version"), size: v("size"),
    sha256: v("sha256").toLowerCase(), shots: v("shots").split("\n").map(s => s.trim()).filter(Boolean), added: v("added") };
  if (!a.sha256) delete a.sha256;
  if (editing >= 0) apps[editing] = a; else apps.push(a);
  $("dlg").close(); setDirty(true); render(); toast("تم الحفظ في المسودة، لا تنسَ تحميل الملف");
};

/* ---------- التصدير ---------- */
const jsonText = () => "[\n" + apps.map(a => JSON.stringify(a)).join(",\n").replace(/</g, "\\u003c") + "\n]";
function save(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  el("a", { href: url, download: name }).click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
}
$("download").onclick = () => {
  if (source) save("index.html", source.replace(BLOCK, (_, a, _b, c) => a + jsonText() + c), "text/html");
  else save("apps.json", jsonText(), "application/json");
  dirty = false; $("dirty").textContent = ""; toast("تم تحميل الملف المحدّث");
};
$("copyJson").onclick = async () => {
  try { await navigator.clipboard.writeText(jsonText()); toast("تم النسخ"); } catch { prompt("انسخ النص:", jsonText()); }
};
