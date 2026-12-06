import { Link, NavLink, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import ThemeToggle from './ThemeToggle';

const LINKS = [
  { to: '/dashboard', label: 'نظرة عامة', end: true },
  { to: '/dashboard/inventory', label: 'المخزون' },
  { to: '/dashboard/maintenance', label: 'الصيانة' },
  { to: '/dashboard/cash', label: 'فودافون كاش / انستا باي' },
  { to: '/dashboard/settings', label: 'إعدادات المحل' },
];

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const { storeName } = useStore();

  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="min-h-screen flex flex-col sm:flex-row">
      <aside className="sm:w-56 bg-panel border-b sm:border-b-0 sm:border-l border-panel2 p-5 flex sm:flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-800 text-cream">{storeName}</h2>
            <ThemeToggle />
          </div>
          <Link
            to="/"
            className="flex items-center gap-1.5 text-xs font-mono text-muted hover:text-teal transition-colors mb-6 w-fit"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 18l6-6-6-6" transform="rotate(180 12 12)" />
            </svg>
            رجوع للصفحة الرئيسية
          </Link>
          <nav className="flex sm:flex-col gap-2 flex-wrap">
            {LINKS.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                className={({ isActive }) =>
                  `px-3 py-2 rounded-lg text-sm font-body transition-colors ${
                    isActive ? 'bg-teal text-deep font-700' : 'text-muted hover:text-cream'
                  }`
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="hidden sm:block">
          {/* <p className="text-xs text-muted mb-2">{user.name}</p> */}
          <button
            onClick={logout}
            className="text-xs font-mono text-red-400 hover:text-red-300"
          >
            تسجيل خروج
          </button>
        </div>
      </aside>
      <main className="flex-1 p-5 sm:p-8">
        <Outlet />
      </main>
    </div>
  );
}
