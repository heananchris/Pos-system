import { NavLink } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { logout } from '../../store/authSlice';
import toast from 'react-hot-toast';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Tags,
  Warehouse,
  ArrowDownToLine,
  ArrowUpFromLine,
  Receipt,
  BarChart3,
  Users,
  UserPlus,
  LogOut,
  ClipboardList
} from 'lucide-react';

export default function Sidebar({ isOpen, setIsOpen }) {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { t } = useTranslation();

  const navItems = [
    { path: '/', icon: LayoutDashboard, key: 'sidebar.dashboard' },
    { path: '/pos', icon: ShoppingCart, key: 'sidebar.pos' },
    { path: '/products', icon: Package, key: 'sidebar.products' },
    { path: '/categories', icon: Tags, key: 'sidebar.categories' },
    { path: '/inventory', icon: Warehouse, key: 'sidebar.inventory' },
    { path: '/stock-in', icon: ArrowDownToLine, key: 'sidebar.stockIn' },
    { path: '/stock-out', icon: ArrowUpFromLine, key: 'sidebar.stockOut' },
    { path: '/sales', icon: Receipt, key: 'sidebar.sales' },
    { path: '/customers', icon: UserPlus, key: 'sidebar.clients' },
    { path: '/reports', icon: BarChart3, key: 'sidebar.reports' },
    { path: '/stock-report', icon: ClipboardList, key: 'sidebar.stockReport' },
    { path: '/returns', icon: BarChart3, key: 'sidebar.returns' },
    { path: '/staff', icon: Users, key: 'sidebar.staff' },
  ];

  const handleLogout = () => {
    dispatch(logout());
    toast.success(t('sidebar.logoutSuccess'));
  };

  return (
    <>
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}
      
      <aside className={`
        fixed top-0 left-0 z-50 h-full w-64 bg-slate-900 dark:bg-slate-950 text-white
        transform transition-transform duration-300 ease-in-out
        ${isOpen ? 'translate-x-0' : '-translate-x-full'}
        lg:translate-x-0
      `}>
        <div className="p-6 border-b border-slate-700">
          <h1 className="text-2xl font-bold text-primary-400">SmartPOS</h1>
          <p className="text-sm text-slate-400">{t('sidebar.subtitle')}</p>
        </div>

        <nav className="p-4 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={() => setIsOpen(false)}
              className={({ isActive }) => `
                flex items-center gap-3 px-4 py-3 rounded-lg transition-colors
                ${isActive 
                  ? 'bg-primary-600 text-white' 
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }
              `}
            >
              <item.icon size={20} />
              <span>{t(item.key)}</span>
            </NavLink>
          ))}
        </nav>

        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-slate-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">{user?.username}</p>
              <p className="text-xs text-slate-400">{t(`sidebar.roles.${user?.role}`)}</p>
            </div>
            <button
              onClick={handleLogout}
              className="p-2 hover:bg-slate-800 rounded-lg transition-colors"
              title={t('sidebar.logout')}
            >
              <LogOut size={20} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
