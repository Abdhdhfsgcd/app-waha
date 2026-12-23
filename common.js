export const $ = id => document.getElementById(id);
export function el(tag, props = {}, ...kids) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids.filter(k => k !== null && k !== undefined));
  return e;
}
/* يقبل روابط http/https والمسارات النسبية فقط */
export function safeUrl(u) {
  /* المسارات النسبية مقبولة مهما كانت طريقة فتح الصفحة، ومن الروابط الكاملة http/https فقط */
  if (!u) return "";
  const clean = String(u).replace(/[\u0000-\u0020]/g, "");
  if (clean.startsWith("data:image/") || /^https?:/i.test(clean)) return u;
  return /^[a-z][a-z0-9+.-]*:/i.test(clean) ? "" : u;
}
export function icon(a) {
  const d = el("div", { className:"icon" });
  d.style.background = `hsl(${[...a.name].reduce((s, c) => s + c.charCodeAt(0), 0) * 7 % 360} 55% 45%)`;
  d.textContent = a.name[0];
  /* بلا أيقونة خاصة: نجلب شعار الموقع الرسمي للتطبيق، وإن فشل يبقى الحرف */
  let src = safeUrl(a.icon);
  if (!src && /^https?:/i.test(a.link || "")) {
    try { src = "https://www.google.com/s2/favicons?sz=128&domain=" + new URL(a.link).hostname; } catch {}
  }
  if (src) {
    const img = el("img", { src, alt:"" });
    img.onload = () => { if (img.naturalWidth > 16) { d.style.background = "#fff"; d.replaceChildren(img); } };
    img.onerror = () => {};
  }
  return d;
}
export const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} }
};
