import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, Construction } from 'lucide-react';
import { getNavigationEntry } from '../layout/navigation';

export function NavigationPlaceholderPage() {
  const { pathname } = useLocation();
  const { group, item } = getNavigationEntry(pathname);

  return (
    <>
      <div className="portal-page-heading">
        <div>
          <p className="portal-eyebrow">{group.label}</p>
          <h1>{item.label}</h1>
        </div>
      </div>

      <section className="portal-placeholder" aria-label={item.label}>
        <span className="portal-placeholder-icon">
          <Construction size={26} aria-hidden="true" />
        </span>
        <div className="portal-placeholder-text">
          <h2>Coming soon</h2>
          <p>This section is under development and will be available shortly.</p>
        </div>
        <Link to="/" className="portal-back-link">
          <ArrowLeft size={15} aria-hidden="true" />
          Back to Dashboard
        </Link>
      </section>
    </>
  );
}
