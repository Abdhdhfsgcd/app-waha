# App Waha

## هيكل المشروع
| الملف | وظيفته |
|---|---|
| `index.html` | هيكل صفحة المتجر فقط |
| `style.css` | كل التنسيقات (الفاتح والداكن) |
| `app.js` | منطق المتجر: القوائم، التفاصيل، العدّاد، التقييم، التعليقات |
| `i18n.js` | نصوص الواجهة بالعربية والإنجليزية |
| `common.js` | دوال مشتركة (أيقونات، فحص الروابط) |
| `firebase.js` | إعدادات Firebase (اتركها فارغة لتعمل بدونه) |
| `apps.json` | **قائمة التطبيقات** (هذا ما تعدّله غالباً) |
| `manager.html` + `manager.css` + `manager.js` | لوحة إدارة محلية لتعديل `apps.json` بواجهة سهلة |
| `admin.html` + `admin.js` | لوحة Firebase (تعليقات الزوار وطلباتهم) |
| `firestore.rules` | قواعد أمان Firebase |
| `manifest.webmanifest` + `sw.js` + `icons/` | التثبيت على الجوال والعمل دون إنترنت |
| `carfinder.apk` | ملف تطبيقك المرفوع مع الموقع |

## النشر على GitHub Pages
ارفع **كل** الملفات والمجلد `icons` إلى المستودع، ثم فعّل Pages من Settings > Pages.
الموقع لا يعمل بفتح index.html من الجهاز مباشرة. للتجربة محلياً شغّل داخل المجلد: `python -m http.server` ثم افتح http://localhost:8000

## إضافة التطبيقات
**الطريقة السهلة:** افتح `manager.html` من جهازك، اختر `apps.json`، أضف وعدّل، ثم حمّل الملف المحدّث وارفعه مكان القديم.
فيها حساب تلقائي لبصمة SHA-256 وحجم ملف التطبيق، ورفع الأيقونة.
(تفتح بالنقر المزدوج، ولا ترفعها إلى الموقع إن لم ترد.)

**يدوياً:** عدّل `apps.json`. الحقول: id (ثابت وفريد)، name، type (apps أو games)، os، desc، descEn، link، icon، version، size، sha256، shots، added (سنة-شهر-يوم، تظهر شارة "جديد" 30 يوماً).

## ربط Firebase (التعليقات والتقييمات بالنصوص وطلب تطبيق)
1. أنشئ مشروعاً في https://console.firebase.google.com ثم أضف تطبيق Web.
2. انسخ apiKey و authDomain و projectId و appId إلى `firebase.js`.
3. Authentication > Sign-in method: فعّل **Email/Password** و **Anonymous**.
4. Authentication > Users: أضف حسابك كمدير، وانسخ الـ UID.
5. Authentication > Settings > Authorized domains: أضف نطاق موقعك مثل appwaha.github.io
6. Firestore Database: أنشئ قاعدة البيانات، ثم في تبويب Rules الصق محتوى `firestore.rules` بعد وضع الـ UID، واضغط Publish.
7. افتح `admin.html` من موقعك، وسجّل الدخول، واضغط "استيراد من apps.json".

بعد الاستيراد تُقرأ التطبيقات من قاعدة البيانات لا من `apps.json`.
قيم إعدادات Firebase في الكود ليست سرية، والحماية تأتي من قواعد الأمان، فلا تتجاوز الخطوة 6.

## ملاحظات
- عدّاد التحميلات وتقييم النجوم يعتمدان على خدمة Abacus المجانية (اسم العدّاد `SPACE` في أعلى app.js، لا تغيّره بعد النشر).
- عند تحديث الملفات إن ظهرت نسخة قديمة، حدّث الصفحة مرتين (الموقع يخزن نسخة للعمل دون إنترنت).
