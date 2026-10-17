import type { ReactNode } from 'react';
import { Moon, Sun } from 'lucide-react';
import { HireDLogo } from '../common/HireDLogo';
import { useTheme } from '../../hooks/useTheme';

export function AuthLayout({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  const { theme, toggleTheme } = useTheme();

  return (
    <main className="auth-page">
      <div className="auth-theme-toggle">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          className="auth-theme-btn"
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </div>
      <div className="auth-decoration" aria-hidden="true">
        <div className="glow glow-primary" />
        <div className="glow glow-green" />
      </div>
      <section className="auth-card" aria-labelledby="page-title">
        <div className="brand">
          <HireDLogo size="lg" showBadge={false} />
        </div>
        <header className="auth-header">
          <h1 id="page-title">{title}</h1>
          <p>{description}</p>
        </header>
        {children}
      </section>
    </main>
  );
}
