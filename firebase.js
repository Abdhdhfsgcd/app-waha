/* الصق إعدادات مشروعك من Firebase (انظر README.md). اتركها كما هي ليعمل الموقع دون قاعدة بيانات */
export const config = { apiKey: "", authDomain: "", projectId: "", appId: "" };

const CDN = "https://www.gstatic.com/firebasejs/10.12.2";
export const enabled = Boolean(config.apiKey);
let cache;
export function firebase() {
  return cache ??= (async () => {
    const [app, auth, db] = await Promise.all(
      ["app", "auth", "firestore"].map(n => import(`${CDN}/firebase-${n}.js`)));
    const a = app.initializeApp(config);
    return { auth, db, au: auth.getAuth(a), store: db.getFirestore(a) };
  })();
}
