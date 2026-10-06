import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { getNavigationEntry } from '../components/layout/navigation';

// Route destinations only. Domain forms, tables, reports, and APIs are future work.
export function NavigationPlaceholderPage() {
  const { pathname } = useLocation();
  const { group, item } = getNavigationEntry(pathname);
  const Icon = group.icon;
  return <>
    <div className="portal-page-heading"><div><p className="portal-eyebrow">{group.label}</p><h1>{item.label}</h1></div></div>
    <section className="portal-placeholder" aria-label={item.label}>
      <span className="portal-section-icon"><Icon size={28} aria-hidden="true" /></span>
      <h2>{item.label}</h2><p>This section will be available soon.</p>
      <Link to="/" className="portal-back-link"><ArrowLeft size={16} aria-hidden="true" />Company Dashboard</Link>
    </section>
  </>;
}
