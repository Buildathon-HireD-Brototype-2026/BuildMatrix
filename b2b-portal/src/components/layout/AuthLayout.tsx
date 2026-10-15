import type { ReactNode } from 'react';
import { HireDLogo } from '../common/HireDLogo';

export function AuthLayout({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <main className="auth-page">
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
