import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { translations } from '../i18n/translations.js';
import { getSettings } from '../services/notificationService.js';
import { useAuth } from './AuthContext.jsx';

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(localStorage.getItem('shecycle_language') || 'en');
  const { user } = useAuth();
  useEffect(() => {
    if (!user) return;
    getSettings().then((settings) => {
      if (settings?.language) {
        setLanguageState(settings.language);
        localStorage.setItem('shecycle_language', settings.language);
      }
    }).catch(() => {});
  }, [user]);
  const setLanguage = (value) => {
    const next = value === 'hi' ? 'hi' : 'en';
    setLanguageState(next);
    localStorage.setItem('shecycle_language', next);
  };
  const value = useMemo(() => ({
    language,
    setLanguage,
    t: (key) => translations[language]?.[key] || translations.en[key] || key,
  }), [language]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used within LanguageProvider');
  return context;
}
