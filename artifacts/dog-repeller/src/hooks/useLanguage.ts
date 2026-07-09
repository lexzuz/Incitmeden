import { useState, useCallback } from 'react';
import { type Lang, detectLang, saveLang, translations, RTL_LANGS } from '../i18n/translations';

export function useLanguage() {
  const [lang, setLangState] = useState<Lang>(() => detectLang());

  const setLang = useCallback((l: Lang) => {
    saveLang(l);
    setLangState(l);
    // Update document dir for RTL support
    document.documentElement.dir = RTL_LANGS.includes(l) ? 'rtl' : 'ltr';
  }, []);

  const t = translations[lang];
  const isRTL = RTL_LANGS.includes(lang);

  return { lang, setLang, t, isRTL };
}
