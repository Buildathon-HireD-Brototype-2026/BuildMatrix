import { ArrowRight, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { companyNavigation } from '../../../components/layout/navigation';

export function DashboardPage() {
  return (
    <>
      <div className="portal-page-heading">
        <div>
          <p className="portal-eyebrow">Dashboard</p>
          <h1>Company Dashboard</h1>
          <p className="portal-page-description">Your orders, trips, and billing in one place.</p>
        </div>
        <Link to="/orders/create" className="portal-create-order">
          <Plus size={18} aria-hidden="true" />
          Create Order
        </Link>
      </div>
      <div className="portal-section-grid">
        {companyNavigation.slice(1).map(({ label, icon: Icon, description, items }) => (
          <section
            key={label}
            className={`portal-section-card portal-section-${label.toLowerCase()}`}
            aria-label={label}
          >
            <div className="portal-section-intro">
              <span className="portal-section-icon">
                <Icon size={24} aria-hidden="true" />
              </span>
              <h2>{label}</h2>
              <p>{description}</p>
            </div>
            <ul className="portal-section-links">
              {items.map((item) => (
                <li key={item.path}>
                  <Link to={item.path}>
                    <span>{item.label}</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

export const CompanyHomePage = DashboardPage;
