import { $, el } from "./common.js";
import { enabled, firebase } from "./firebase.js";

const say = m => $("msg").textContent = m;
const form = $("app");
const field = n => form.elements[n];

if (!enabled) say("لوحة التحكم تحتاج ربط Firebase. اتبع الخطوات في README.md");
else start().catch(e => say("تعذّر الاتصال: " + e.message));

async function start() {
  const { auth, au, db, store } = await firebase();
  const run = async (fn, ok) => {
    try { await fn(); say(ok || ""); }
    catch (e) { say("لم تنجح العملية: " + (e.code || e.message)); }
  };
  const button = (text, onclick) => el("button", { type:"button", textContent:text, onclick });
  const row = (label, ...buttons) => el("div", { className:"item row" }, el("span", { className:"grow", textContent:label }), ...buttons);
  const remove = (label, ...path) => button("حذف", () => {
    if (confirm(`حذف «${label}»؟`)) run(async () => { await db.deleteDoc(db.doc(store, ...path)); await refresh(); }, "تم الحذف");
  });

  async function reviews(id) {
    const snap = await db.getDocs(db.collection(store, "ratings", id, "items"));
    const box = el("dialog", {});
    box.append(el("h2", { textContent:"التعليقات" }), ...snap.docs.map(d => {
      const r = d.data();
      const line = row(`${r.name} ${"★".repeat(r.stars)} — ${r.text}`);
      line.append(button("حذف", () => run(async () => { await db.deleteDoc(d.ref); line.remove(); }, "تم الحذف")));
      return line;
    }), button("إغلاق", () => box.remove()));
    document.body.append(box); box.showModal();
  }
  function edit(id, a) {
    form.reset();
    for (const n of ["name", "type", "desc", "descEn", "link", "icon", "version", "size", "sha256", "added"]) field(n).value = a[n] || "";
    field("id").value = id;
    field("os").value = (a.os || []).join(", ");
    field("shots").value = (a.shots || []).join("\n");
    form.scrollIntoView();
  }
  async function refresh() {
    const apps = await db.getDocs(db.collection(store, "apps"));
    $("apps").replaceChildren(...apps.docs.map(d => {
      const a = d.data();
      return row(a.name, button("تعديل", () => edit(d.id, a)), button("التعليقات", () => run(() => reviews(d.id))), remove(a.name, "apps", d.id));
    }));
    const notes = await db.getDocs(db.query(db.collection(store, "comments"), db.orderBy("at", "desc"), db.limit(100)));
    $("comments").replaceChildren(...notes.docs.map(d => row(`${d.data().name} — ${d.data().text}`, remove(d.data().name, "comments", d.id))));
    const reqs = await db.getDocs(db.query(db.collection(store, "requests"), db.orderBy("at", "desc"), db.limit(100)));
    $("requests").replaceChildren(...reqs.docs.map(d => row(`${d.data().name} — ${d.data().notes}`, remove(d.data().name, "requests", d.id))));
  }
  const today = () => { field("added").value = new Date().toISOString().slice(0, 10); };
  form.onreset = () => setTimeout(() => { if (!field("added").value) today(); });
  today();

  form.onsubmit = e => {
    e.preventDefault();
    const { id, ...data } = Object.fromEntries(new FormData(form));
    data.os = data.os.split(/[,،]/).map(s => s.trim()).filter(Boolean);
    data.shots = data.shots.split("\n").map(s => s.trim()).filter(Boolean);
    run(async () => { await db.setDoc(db.doc(store, "apps", id), data); form.reset(); await refresh(); }, "تم الحفظ");
  };
  $("import").onclick = () => run(async () => {
    const list = await (await fetch("apps.json", { cache:"no-cache" })).json();
    const existing = new Set((await db.getDocs(db.collection(store, "apps"))).docs.map(d => d.id));
    for (const { id, ...data } of list) if (!existing.has(id)) await db.setDoc(db.doc(store, "apps", id), data);
    await refresh();
  }, "تم الاستيراد");

  $("login").onsubmit = e => {
    e.preventDefault();
    const { email, password } = Object.fromEntries(new FormData(e.target));
    run(() => auth.signInWithEmailAndPassword(au, email, password));
  };
  $("out").onclick = () => auth.signOut(au);
  auth.onAuthStateChanged(au, user => {
    const admin = Boolean(user && !user.isAnonymous);
    $("login").hidden = admin; $("panel").hidden = !admin; $("out").hidden = !admin;
    if (admin) run(refresh);
  });
}
