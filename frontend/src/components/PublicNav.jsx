import { Link } from 'react-router-dom';
import ThemeToggle from './ThemeToggle';

export default function PublicNav() {
  return (
    <header className="sticky top-0 z-50 bg-deep/90 backdrop-blur border-b border-panel2">
      <nav className="max-w-6xl mx-auto flex items-center justify-between px-5 py-4">
        <Link to="/" className="font-display font-800 text-xl text-cream">
          أبو حفصة <span className="text-gold">ستور</span>
        </Link>
        <div className="hidden sm:flex items-center gap-6 font-body text-sm text-muted">
          <a href="#services" className="hover:text-cream transition-colors">
            الخدمات
          </a>
          <a href="#catalog" className="hover:text-cream transition-colors">
            الموبايلات المتاحة
          </a>
          <a href="#track" className="hover:text-cream transition-colors">
            متابعة الصيانة
          </a>
          <a href="#contact" className="hover:text-cream transition-colors">
            تواصل معانا
          </a>
        </div>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link
            to="/login"
            className="text-xs font-mono text-muted border border-panel2 rounded-full px-3 py-1.5 hover:border-teal hover:text-teal transition-colors"
          >
            دخول الموظفين
          </Link>
        </div>
      </nav>
    </header>
  );
}

