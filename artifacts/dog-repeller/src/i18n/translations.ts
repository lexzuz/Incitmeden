export type Lang =
  | 'no' | 'en' | 'hi' | 'ur' | 'fa'
  | 'tr' | 'bg' | 'ro' | 'id' | 'ar';

export const RTL_LANGS: Lang[] = ['ur', 'fa', 'ar'];

export interface Translations {
  subtitle: string;
  on: string;
  off: string;
  inactive: string;
  sending: string;
  pulsing: string;
  mode: string;
  continuous: string;
  pulse: string;
  presets: string;
  puppy: string;
  standard: string;
  intense: string;
  frequency: string;
  volume: string;
  info: string;
  ariaStart: string;
  ariaStop: string;
  // Bark detection
  autoMode: string;
  autoModeHint: string;
  listening: string;
  barkDetected: string;
  permissionDenied: string;
  requesting: string;
  silenceLabel: string; // "Stop after silence:"
  // Pending mic activation (restored from last session)
  activateMicPrompt: string;
  activateMicButton: string;
  activateMicDismiss: string;
  // Premium / freemium
  premiumTitle: string;
  premiumBenefit: string;
  premiumPrice: string;
  premiumUpgrade: string;
  premiumActive: string;
  premiumDaysLeft: string; // appended after number, e.g. "728 days remaining"
  // Ad modal
  adWatchTitle: string;
  adWatchSubtitle: string;
  adSkip: string;
  adSkipIn: string; // "Skip in" (followed by "Ns")
  earphoneWarning: string;
}

export const translations: Record<Lang, Translations> = {
  no: {
    subtitle: 'Høyfrekvent hundefraskrekker',
    on: 'PÅ', off: 'AV',
    inactive: 'Inaktiv',
    sending: 'Sender',
    pulsing: 'Pulserer',
    mode: 'Modus',
    continuous: 'Kontinuerlig', pulse: 'Pulserende',
    presets: 'Forhåndsinnstillinger',
    puppy: 'Valp', standard: 'Standard', intense: 'Intens',
    frequency: 'Frekvens (manuell)',
    volume: 'Intensitet',
    info: 'Du hører kanskje ingenting — det er normalt! Lyden (15–20 kHz) er designet for å være utenfor de fleste voksnes hørsel, men hunder hører den tydelig. Lydmåleren ovenfor bekrefter at den sendes. Rekkevidde: 5–10 meter.',
    ariaStart: 'Start lyd', ariaStop: 'Stopp lyd',
    autoMode: 'Auto-deteksjon', autoModeHint: 'Starter automatisk når hunden bjeffing',
    listening: 'Lytter etter bjeffing...', barkDetected: 'Bjeffing oppdaget! 🐕',
    permissionDenied: 'Mikrofontilgang nektet', requesting: 'Ber om mikrofon...',
    silenceLabel: 'Slå av etter stillhet:',
    activateMicPrompt: 'Auto-deteksjon var på sist — trykk for å aktivere mikrofon',
    activateMicButton: 'Aktiver mikrofon', activateMicDismiss: 'Ikke nå',
    premiumTitle: 'HundStopp Premium',
    premiumBenefit: 'Auto-detect starter automatisk — hver dag',
    premiumPrice: 'Engangsbetaling · 2 år',
    premiumUpgrade: 'Oppgrader',
    premiumActive: 'Premium aktivt',
    premiumDaysLeft: 'dager igjen',
    adWatchTitle: 'Se en kort annonse',
    adWatchSubtitle: 'for å bruke Auto-detect i dag',
    adSkip: 'Hopp over', adSkipIn: 'Hopp over om',
    earphoneWarning: 'Ta ut øreproppene — lyden sendes kun gjennom høyttaleren.',
  },
  en: {
    subtitle: 'High-Frequency Dog Repeller',
    on: 'ON', off: 'OFF',
    inactive: 'Inactive',
    sending: 'Emitting',
    pulsing: 'Pulsing',
    mode: 'Mode',
    continuous: 'Continuous', pulse: 'Pulse',
    presets: 'Presets',
    puppy: 'Puppy', standard: 'Standard', intense: 'Intense',
    frequency: 'Frequency (manual)',
    volume: 'Intensity',
    info: 'You may hear nothing — that\'s normal! The sound (15–20 kHz) is designed to be outside most adults\' hearing range, but dogs hear it clearly. The meter above confirms it\'s working. Range: 5–10 meters.',
    ariaStart: 'Start sound', ariaStop: 'Stop sound',
    autoMode: 'Auto-detect', autoModeHint: 'Starts automatically when dog barks',
    listening: 'Listening for barking...', barkDetected: 'Bark detected! 🐕',
    permissionDenied: 'Microphone access denied', requesting: 'Requesting microphone...',
    silenceLabel: 'Stop after silence:',
    activateMicPrompt: 'Auto-detect was on last time — tap to activate microphone',
    activateMicButton: 'Activate microphone', activateMicDismiss: 'Not now',
    premiumTitle: 'HundStopp Premium',
    premiumBenefit: 'Auto-detect starts automatically — every day',
    premiumPrice: 'One-time payment · 2 years',
    premiumUpgrade: 'Upgrade',
    premiumActive: 'Premium active',
    premiumDaysLeft: 'days remaining',
    adWatchTitle: 'Watch a short ad',
    adWatchSubtitle: 'to use Auto-detect today',
    adSkip: 'Skip', adSkipIn: 'Skip in',
    earphoneWarning: 'Remove earphones — sound plays through the speaker only.',
  },
  hi: {
    subtitle: 'उच्च-आवृत्ति कुत्ता भगाने वाला',
    on: 'चालू', off: 'बंद',
    inactive: 'निष्क्रिय',
    sending: 'भेज रहा है',
    pulsing: 'स्पंदित',
    mode: 'मोड',
    continuous: 'निरंतर', pulse: 'स्पंदित',
    presets: 'पूर्व-निर्धारित',
    puppy: 'पिल्ला', standard: 'मानक', intense: 'तीव्र',
    frequency: 'आवृत्ति (मैनुअल)',
    volume: 'तीव्रता',
    info: 'आपका फोन उच्च-आवृत्ति ध्वनि (15–20 kHz) भेजता है जो कुत्ते स्पष्ट रूप से सुन सकते हैं लेकिन अधिकांश इंसान मुश्किल से सुन पाते हैं। स्पंदित मोड जिद्दी कुत्तों के लिए अधिक प्रभावी हो सकता है। दूरी: 5–10 मीटर।',
    ariaStart: 'ध्वनि शुरू करें', ariaStop: 'ध्वनि बंद करें',
    autoMode: 'ऑटो-डिटेक्ट', autoModeHint: 'भौंकने पर अपने आप शुरू होता है',
    listening: 'भौंकने की आवाज़ सुन रहा है...', barkDetected: 'भौंकना पकड़ा! 🐕',
    permissionDenied: 'माइक्रोफ़ोन अनुमति नहीं मिली', requesting: 'माइक्रोफ़ोन मांग रहा है...',
    silenceLabel: 'चुप्पी के बाद बंद करें:',
    activateMicPrompt: 'पिछली बार ऑटो-डिटेक्ट चालू था — माइक्रोफ़ोन चालू करने के लिए टैप करें',
    activateMicButton: 'माइक्रोफ़ोन चालू करें', activateMicDismiss: 'अभी नहीं',
    premiumTitle: 'HundStopp Premium',
    premiumBenefit: 'ऑटो-डिटेक्ट हर दिन अपने आप चालू होता है',
    premiumPrice: 'एक बार भुगतान · 2 साल',
    premiumUpgrade: 'अपग्रेड करें',
    premiumActive: 'प्रीमियम सक्रिय',
    premiumDaysLeft: 'दिन शेष',
    adWatchTitle: 'एक छोटा विज्ञापन देखें',
    adWatchSubtitle: 'आज Auto-detect उपयोग करने के लिए',
    adSkip: 'छोड़ें', adSkipIn: 'में छोड़ें',
    earphoneWarning: 'ईयरफोन निकालें — आवाज़ केवल स्पीकर से निकलती है।',
  },
  ur: {
    subtitle: 'اعلی تعدد کتا بھگانے والا',
    on: 'آن', off: 'آف',
    inactive: 'غیر فعال',
    sending: 'بھیج رہا ہے',
    pulsing: 'پلس',
    mode: 'موڈ',
    continuous: 'مسلسل', pulse: 'پلس',
    presets: 'پیشگی ترتیبات',
    puppy: 'پپی', standard: 'معیاری', intense: 'شدید',
    frequency: 'فریکوئنسی (دستی)',
    volume: 'شدت',
    info: 'آپ کا فون اعلی تعدد آواز (15–20 kHz) بھیجتا ہے جو کتے واضح طور پر سن سکتے ہیں لیکن زیادہ تر انسان مشکل سے سن پاتے ہیں۔ پلس موڈ ضدی کتوں کے لیے زیادہ موثر ہو سکتا ہے۔ دوری: 5–10 میٹر۔',
    ariaStart: 'آواز شروع کریں', ariaStop: 'آواز بند کریں',
    autoMode: 'آٹو-ڈیٹیکٹ', autoModeHint: 'بھونکنے پر خودکار شروع ہوتا ہے',
    listening: 'بھونکنے کی آواز سن رہا ہے...', barkDetected: 'بھونکنا پکڑا! 🐕',
    permissionDenied: 'مائکروفون رسائی سے انکار', requesting: 'مائکروفون مانگ رہا ہے...',
    silenceLabel: 'خاموشی کے بعد بند کریں:',
    activateMicPrompt: 'پچھلی بار آٹو-ڈیٹیکٹ آن تھا — مائکروفون چالو کرنے کے لیے ٹیپ کریں',
    activateMicButton: 'مائکروفون چالو کریں', activateMicDismiss: 'ابھی نہیں',
    premiumTitle: 'HundStopp Premium',
    premiumBenefit: 'آٹو-ڈیٹیکٹ ہر روز خودکار شروع ہوتا ہے',
    premiumPrice: 'ایک بار ادائیگی · 2 سال',
    premiumUpgrade: 'اپ گریڈ کریں',
    premiumActive: 'پریمیم فعال',
    premiumDaysLeft: 'دن باقی',
    adWatchTitle: 'ایک چھوٹا اشتہار دیکھیں',
    adWatchSubtitle: 'آج Auto-detect استعمال کرنے کے لیے',
    adSkip: 'چھوڑیں', adSkipIn: 'میں چھوڑیں',
    earphoneWarning: 'ایئر فون نکالیں — آواز صرف اسپیکر سے آتی ہے۔',
  },
  fa: {
    subtitle: 'دفع‌کننده سگ با فرکانس بالا',
    on: 'روشن', off: 'خاموش',
    inactive: 'غیرفعال',
    sending: 'در حال ارسال',
    pulsing: 'پالس',
    mode: 'حالت',
    continuous: 'پیوسته', pulse: 'پالسی',
    presets: 'پیش‌تنظیمات',
    puppy: 'توله', standard: 'استاندارد', intense: 'شدید',
    frequency: 'فرکانس (دستی)',
    volume: 'شدت',
    info: 'گوشی شما امواج صوتی با فرکانس بالا (15–20 کیلوهرتز) منتشر می‌کند که سگ‌ها آن را به وضوح می‌شنوند اما اکثر انسان‌ها به سختی متوجه می‌شوند. حالت پالسی برای سگ‌های مقاوم‌تر ممکن است موثرتر باشد. برد: 5–10 متر.',
    ariaStart: 'شروع صدا', ariaStop: 'توقف صدا',
    autoMode: 'تشخیص خودکار', autoModeHint: 'با پارس کردن سگ به طور خودکار شروع می‌شود',
    listening: 'در حال گوش دادن به پارس...', barkDetected: 'پارس شناسایی شد! 🐕',
    permissionDenied: 'دسترسی به میکروفون رد شد', requesting: 'درخواست میکروفون...',
    silenceLabel: 'پس از سکوت خاموش شود:',
    activateMicPrompt: 'دفعه قبل تشخیص خودکار روشن بود — برای فعال‌سازی میکروفون ضربه بزنید',
    activateMicButton: 'فعال‌سازی میکروفون', activateMicDismiss: 'نه الان',
    premiumTitle: 'HundStopp Premium',
    premiumBenefit: 'تشخیص خودکار هر روز شروع می‌شود',
    premiumPrice: 'پرداخت یکباره · ۲ سال',
    premiumUpgrade: 'ارتقا',
    premiumActive: 'پریمیوم فعال',
    premiumDaysLeft: 'روز باقیمانده',
    adWatchTitle: 'یک آگهی کوتاه ببینید',
    adWatchSubtitle: 'برای استفاده از تشخیص خودکار امروز',
    adSkip: 'رد کردن', adSkipIn: 'رد در',
    earphoneWarning: 'هندزفری را بکشید — صدا فقط از بلندگو پخش می‌شود.',
  },
  tr: {
    subtitle: 'Yüksek Frekanslı Köpek Kovucu',
    on: 'AÇIK', off: 'KAPALI',
    inactive: 'Pasif',
    sending: 'Yayınlanıyor',
    pulsing: 'Atımlı',
    mode: 'Mod',
    continuous: 'Sürekli', pulse: 'Atımlı',
    presets: 'Ön Ayarlar',
    puppy: 'Yavru', standard: 'Standart', intense: 'Yoğun',
    frequency: 'Frekans (manuel)',
    volume: 'Yoğunluk',
    info: 'Telefonunuz, köpeklerin açıkça duyabildiği ancak çoğu insanın neredeyse hiç duymadığı yüksek frekanslı sesler (15–20 kHz) yayar. Atımlı mod, inatçı köpekler için daha etkili olabilir. Menzil: 5–10 metre.',
    ariaStart: 'Sesi başlat', ariaStop: 'Sesi durdur',
    autoMode: 'Otomatik algıla', autoModeHint: 'Havlamada otomatik başlar',
    listening: 'Havlama dinleniyor...', barkDetected: 'Havlama algılandı! 🐕',
    permissionDenied: 'Mikrofon erişimi reddedildi', requesting: 'Mikrofon isteniyor...',
    silenceLabel: 'Sessizlikte durdur:',
    activateMicPrompt: 'Otomatik algılama son seferinde açıktı — mikrofonu etkinleştirmek için dokunun',
    activateMicButton: 'Mikrofonu etkinleştir', activateMicDismiss: 'Şimdi değil',
    premiumTitle: 'HundStopp Premium',
    premiumBenefit: 'Otomatik algılama her gün başlar',
    premiumPrice: 'Tek seferlik ödeme · 2 yıl',
    premiumUpgrade: 'Yükselt',
    premiumActive: 'Premium aktif',
    premiumDaysLeft: 'gün kaldı',
    adWatchTitle: 'Kısa bir reklam izleyin',
    adWatchSubtitle: 'bugün Otomatik algılamayı kullanmak için',
    adSkip: 'Atla', adSkipIn: 'Saniye sonra atla:',
    earphoneWarning: 'Kulaklıkları çıkarın — ses yalnızca hoparlörden çıkar.',
  },
  bg: {
    subtitle: 'Високочестотен прогонвач на кучета',
    on: 'ВКЛ', off: 'ИЗКЛ',
    inactive: 'Неактивен',
    sending: 'Излъчва',
    pulsing: 'Пулс',
    mode: 'Режим',
    continuous: 'Непрекъснат', pulse: 'Пулсиращ',
    presets: 'Предварителни',
    puppy: 'Кученце', standard: 'Стандарт', intense: 'Интензивен',
    frequency: 'Честота (ръчно)',
    volume: 'Интензивност',
    info: 'Телефонът ви излъчва високочестотни звуци (15–20 kHz), които кучетата чуват ясно, но повечето хора едва забелязват. Пулсиращият режим може да бъде по-ефективен при упорити кучета. Обхват: 5–10 метра.',
    ariaStart: 'Пусни звук', ariaStop: 'Спри звук',
    autoMode: 'Авто-засичане', autoModeHint: 'Стартира автоматично при лай',
    listening: 'Слуша за лай...', barkDetected: 'Лай открит! 🐕',
    permissionDenied: 'Достъпът до микрофон е отказан', requesting: 'Заявка за микрофон...',
    silenceLabel: 'Спри след тишина:',
    activateMicPrompt: 'Авто-засичането беше включено — натиснете за активиране на микрофона',
    activateMicButton: 'Активирай микрофон', activateMicDismiss: 'Не сега',
    premiumTitle: 'HundStopp Premium',
    premiumBenefit: 'Авто-засичането стартира автоматично всеки ден',
    premiumPrice: 'Еднократно плащане · 2 години',
    premiumUpgrade: 'Надгради',
    premiumActive: 'Премиум активен',
    premiumDaysLeft: 'дни остават',
    adWatchTitle: 'Гледайте кратка реклама',
    adWatchSubtitle: 'за да използвате Авто-засичане днес',
    adSkip: 'Пропусни', adSkipIn: 'Пропусни след',
    earphoneWarning: 'Извадете слушалките — звукът излиза само от високоговорителя.',
  },
  ro: {
    subtitle: 'Respingător de câini cu înaltă frecvență',
    on: 'PORNIT', off: 'OPRIT',
    inactive: 'Inactiv',
    sending: 'Emite',
    pulsing: 'Pulsează',
    mode: 'Mod',
    continuous: 'Continuu', pulse: 'Pulsatoriu',
    presets: 'Presetări',
    puppy: 'Cățeluș', standard: 'Standard', intense: 'Intens',
    frequency: 'Frecvență (manual)',
    volume: 'Intensitate',
    info: 'Telefonul dvs. emite sunete de înaltă frecvență (15–20 kHz) pe care câinii le aud clar, dar pe care majoritatea oamenilor abia le percep. Modul pulsatoriu poate fi mai eficient pentru câinii agresivi. Rază: 5–10 metri.',
    ariaStart: 'Pornește sunetul', ariaStop: 'Oprește sunetul',
    autoMode: 'Detectare auto', autoModeHint: 'Pornește automat la lătrat',
    listening: 'Ascultă lătratul...', barkDetected: 'Lătrat detectat! 🐕',
    permissionDenied: 'Acces microfon refuzat', requesting: 'Se solicită microfonul...',
    silenceLabel: 'Oprește după tăcere:',
    activateMicPrompt: 'Detectarea automată era activă — atingeți pentru a activa microfonul',
    activateMicButton: 'Activează microfonul', activateMicDismiss: 'Nu acum',
    premiumTitle: 'HundStopp Premium',
    premiumBenefit: 'Detectarea auto pornește automat zilnic',
    premiumPrice: 'Plată unică · 2 ani',
    premiumUpgrade: 'Actualizează',
    premiumActive: 'Premium activ',
    premiumDaysLeft: 'zile rămase',
    adWatchTitle: 'Urmărește un anunț scurt',
    adWatchSubtitle: 'pentru a folosi Detectarea auto azi',
    adSkip: 'Sari', adSkipIn: 'Sari în',
    earphoneWarning: 'Scoateți căștile — sunetul iese doar prin difuzor.',
  },
  id: {
    subtitle: 'Pengusir Anjing Frekuensi Tinggi',
    on: 'AKTIF', off: 'MATI',
    inactive: 'Tidak Aktif',
    sending: 'Memancarkan',
    pulsing: 'Berdenyut',
    mode: 'Mode',
    continuous: 'Terus-menerus', pulse: 'Berdenyut',
    presets: 'Praset',
    puppy: 'Anak Anjing', standard: 'Standar', intense: 'Intens',
    frequency: 'Frekuensi (manual)',
    volume: 'Intensitas',
    info: 'Ponsel Anda memancarkan suara frekuensi tinggi (15–20 kHz) yang anjing dengar dengan jelas tetapi sebagian besar manusia hampir tidak mendengar. Mode berdenyut mungkin lebih efektif untuk anjing yang keras kepala. Jangkauan: 5–10 meter.',
    ariaStart: 'Mulai suara', ariaStop: 'Hentikan suara',
    autoMode: 'Deteksi otomatis', autoModeHint: 'Mulai otomatis saat anjing menggonggong',
    listening: 'Mendengarkan gonggongan...', barkDetected: 'Gonggongan terdeteksi! 🐕',
    permissionDenied: 'Akses mikrofon ditolak', requesting: 'Meminta mikrofon...',
    silenceLabel: 'Hentikan setelah sunyi:',
    activateMicPrompt: 'Deteksi otomatis aktif terakhir kali — ketuk untuk mengaktifkan mikrofon',
    activateMicButton: 'Aktifkan mikrofon', activateMicDismiss: 'Nanti saja',
    premiumTitle: 'HundStopp Premium',
    premiumBenefit: 'Deteksi otomatis mulai setiap hari',
    premiumPrice: 'Bayar sekali · 2 tahun',
    premiumUpgrade: 'Tingkatkan',
    premiumActive: 'Premium aktif',
    premiumDaysLeft: 'hari tersisa',
    adWatchTitle: 'Tonton iklan singkat',
    adWatchSubtitle: 'untuk menggunakan Deteksi otomatis hari ini',
    adSkip: 'Lewati', adSkipIn: 'Lewati dalam',
    earphoneWarning: 'Lepas earphone — suara hanya keluar dari speaker.',
  },
  ar: {
    subtitle: 'طارد الكلاب بالموجات فوق الصوتية',
    on: 'تشغيل', off: 'إيقاف',
    inactive: 'غير نشط',
    sending: 'يُرسل',
    pulsing: 'نبضي',
    mode: 'الوضع',
    continuous: 'مستمر', pulse: 'نبضي',
    presets: 'الإعدادات المسبقة',
    puppy: 'جرو', standard: 'عادي', intense: 'قوي',
    frequency: 'التردد (يدوي)',
    volume: 'الشدة',
    info: 'قد لا تسمع شيئًا — وهذا طبيعي! الصوت (15–20 كيلوهرتز) مصمم ليكون خارج نطاق سمع معظم البشر، لكن الكلاب تسمعه بوضوح. يُظهر المقياس أعلاه أنه يعمل. النطاق: 5–10 أمتار.',
    ariaStart: 'تشغيل الصوت', ariaStop: 'إيقاف الصوت',
    autoMode: 'الكشف التلقائي', autoModeHint: 'يبدأ تلقائياً عند سماع النباح',
    listening: 'يستمع لنباح الكلاب...', barkDetected: 'تم اكتشاف النباح! 🐕',
    permissionDenied: 'تم رفض الوصول إلى الميكروفون', requesting: 'طلب الوصول إلى الميكروفون...',
    silenceLabel: 'إيقاف بعد الصمت:',
    activateMicPrompt: 'كان الكشف التلقائي مفعلاً — اضغط لتفعيل الميكروفون',
    activateMicButton: 'تفعيل الميكروفون', activateMicDismiss: 'ليس الآن',
    premiumTitle: 'HundStopp Premium',
    premiumBenefit: 'يبدأ الكشف التلقائي تلقائياً كل يوم',
    premiumPrice: 'دفعة واحدة · سنتان',
    premiumUpgrade: 'ترقية',
    premiumActive: 'بريميوم نشط',
    premiumDaysLeft: 'أيام متبقية',
    adWatchTitle: 'شاهد إعلاناً قصيراً',
    adWatchSubtitle: 'لاستخدام الكشف التلقائي اليوم',
    adSkip: 'تخطي', adSkipIn: 'تخطي في',
    earphoneWarning: 'أزل سماعات الأذن — الصوت يخرج من مكبر الصوت فقط.',
  },
};

export const LANG_META: Record<Lang, { flag: string; label: string }> = {
  no: { flag: '🇳🇴', label: 'Norsk' },
  en: { flag: '🇬🇧', label: 'English' },
  hi: { flag: '🇮🇳', label: 'हिन्दी' },
  ur: { flag: '🇵🇰', label: 'اردو' },
  fa: { flag: '🇮🇷', label: 'فارسی' },
  tr: { flag: '🇹🇷', label: 'Türkçe' },
  bg: { flag: '🇧🇬', label: 'Български' },
  ro: { flag: '🇷🇴', label: 'Română' },
  id: { flag: '🇮🇩', label: 'Indonesia' },
  ar: { flag: '🇸🇾', label: 'العربية' },
};

const BROWSER_LANG_MAP: Record<string, Lang> = {
  no: 'no', nb: 'no', nn: 'no',
  en: 'en',
  hi: 'hi',
  ur: 'ur',
  fa: 'fa', 'fa-ir': 'fa',
  tr: 'tr',
  bg: 'bg',
  ro: 'ro',
  id: 'id',
  ar: 'ar',
};

export function detectLang(): Lang {
  const saved = localStorage.getItem('hundstopp_lang') as Lang | null;
  if (saved && translations[saved]) return saved;

  const browser = navigator.language?.toLowerCase() ?? '';
  const primary = browser.split('-')[0];
  return BROWSER_LANG_MAP[browser] ?? BROWSER_LANG_MAP[primary] ?? 'en';
}

export function saveLang(lang: Lang) {
  localStorage.setItem('hundstopp_lang', lang);
}
