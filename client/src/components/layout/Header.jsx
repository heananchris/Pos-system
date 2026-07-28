import { Menu, Bell, Globe, Sun, Moon, ChevronDown } from 'lucide-react';
import { useState, useRef, useEffect, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { setTheme } from '../../store/themeSlice';

export default function Header({ setIsSidebarOpen }) {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { darkMode } = useSelector((state) => state.theme);
  const { i18n, t } = useTranslation();
  const [themeOpen, setThemeOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (!themeOpen) return;
    const handleClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setThemeOpen(false);
      }
    };
    requestAnimationFrame(() => document.addEventListener('click', handleClick));
    return () => document.removeEventListener('click', handleClick);
  }, [themeOpen]);

  const toggleLanguage = () => {
    const newLang = i18n.language === 'en' ? 'km' : 'en';
    i18n.changeLanguage(newLang);
  };

  const handleSetTheme = useCallback((value) => {
    dispatch(setTheme(value));
    setThemeOpen(false);
  }, [dispatch]);

  return (
    <header className="h-16 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between px-6">
      <div className="flex items-center gap-4">
        <button
          onClick={() => setIsSidebarOpen(true)}
          className="lg:hidden p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg"
        >
          <Menu size={24} className="text-slate-800 dark:text-slate-200" />
        </button>
        <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">
          {t('header.welcome')}, {user?.username}
        </h2>
      </div>
      <div className="flex items-center gap-4">
        <button
          onClick={toggleLanguage}
          className="flex items-center gap-2 px-3 py-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 rounded-lg text-sm font-medium transition-colors text-slate-700 dark:text-slate-200"
          title={t('header.toggleLanguage')}
        >
          <Globe size={18} />
          <span>{i18n.language === 'en' ? 'EN' : 'KH'}</span>
        </button>

        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setThemeOpen((prev) => !prev)}
            className="flex items-center gap-2 px-3 py-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 rounded-lg text-sm font-medium transition-colors text-slate-700 dark:text-slate-200"
          >
            {darkMode ? <Moon size={18} /> : <Sun size={18} />}
            <span>{darkMode ? t('header.darkMode') : t('header.lightMode')}</span>
            <ChevronDown size={14} className={`transition-transform ${themeOpen ? 'rotate-180' : ''}`} />
          </button>
          {themeOpen && (
            <div className="absolute right-0 mt-2 w-40 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg z-50 py-1">
              <button
                onClick={() => handleSetTheme(false)}
                className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
                  !darkMode
                    ? 'text-primary-600 bg-primary-50 dark:bg-primary-900/20 dark:text-primary-400'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <Sun size={16} />
                <span>{t('header.lightMode')}</span>
              </button>
              <button
                onClick={() => handleSetTheme(true)}
                className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
                  darkMode
                    ? 'text-primary-600 bg-primary-50 dark:bg-primary-900/20 dark:text-primary-400'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <Moon size={16} />
                <span>{t('header.darkMode')}</span>
              </button>
            </div>
          )}
        </div>

        <button className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg relative">
          <Bell size={20} className="text-slate-600 dark:text-slate-300" />
          <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>
        </button>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-primary-600 rounded-full flex items-center justify-center text-white font-medium">
            {user?.username?.charAt(0).toUpperCase()}
          </div>
          <span className="hidden sm:block text-sm font-medium text-slate-700 dark:text-slate-200">{user?.username}</span>
        </div>
      </div>
    </header>
  );
}
