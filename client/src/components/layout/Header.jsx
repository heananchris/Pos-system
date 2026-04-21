import { Menu, Bell, Globe } from 'lucide-react';
import { useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';

export default function Header({ setIsSidebarOpen }) {
  const { user } = useSelector((state) => state.auth);
  const { i18n, t } = useTranslation();

  const toggleLanguage = () => {
    const newLang = i18n.language === 'en' ? 'km' : 'en';
    i18n.changeLanguage(newLang);
  };

  return (
    <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6">
      <div className="flex items-center gap-4">
        <button
          onClick={() => setIsSidebarOpen(true)}
          className="lg:hidden p-2 hover:bg-slate-100 rounded-lg"
        >
          <Menu size={24} />
        </button>
        <h2 className="text-lg font-semibold text-slate-800">
          {t('header.welcome')}, {user?.name}
        </h2>
      </div>
      <div className="flex items-center gap-4">
        <button
          onClick={toggleLanguage}
          className="flex items-center gap-2 px-3 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm font-medium transition-colors"
          title={t('header.toggleLanguage')}
        >
          <Globe size={18} />
          <span>{i18n.language === 'en' ? 'EN' : 'KH'}</span>
        </button>
        <button className="p-2 hover:bg-slate-100 rounded-lg relative">
          <Bell size={20} />
          <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>
        </button>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-primary-600 rounded-full flex items-center justify-center text-white font-medium">
            {user?.name?.charAt(0).toUpperCase()}
          </div>
          <span className="hidden sm:block text-sm font-medium">{user?.name}</span>
        </div>
      </div>
    </header>
  );
}
