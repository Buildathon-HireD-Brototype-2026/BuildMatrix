import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, X } from 'lucide-react';
import { companyNavigation } from './navigation';

export function Sidebar({ onNavigate, onClose }: { onNavigate?: () => void; onClose?: () => void }) {
  const { pathname } = useLocation();
  const activeGroup = companyNavigation.find(group => group.items.some(item => item.path === pathname))?.label ?? 'Dashboard';
  const [expandedGroup, setExpandedGroup] = useState(activeGroup);

  useEffect(() => {
    setExpandedGroup(activeGroup);
  }, [activeGroup]);

  return <div className="portal-sidebar-content">
    <div className="portal-sidebar-brand">
      <Link to="/" className="portal-brand" onClick={onNavigate} aria-label="HireD Company Dashboard">
        <span className="brand-mark">H</span><span>HireD</span><span className="brand-badge">B2B</span>
      </Link>
      {onClose && <button type="button" className="portal-icon-button" onClick={onClose} aria-label="Close navigation"><X size={20} /></button>}
    </div>
    <nav className="portal-navigation" aria-label="Company navigation">
      {companyNavigation.map(({ label, icon: Icon, items }) => {
        const isExpanded = expandedGroup === label;
        const groupId = `portal-nav-${label.toLowerCase()}`;
        return <section className="portal-nav-group" key={label} aria-label={label}>
          <h2>
            <button type="button" className="portal-nav-group-toggle" aria-expanded={isExpanded} aria-controls={groupId} onClick={() => setExpandedGroup(current => current === label ? '' : label)}>
              <Icon size={16} aria-hidden="true" /><span>{label}</span><ChevronDown className="portal-nav-group-chevron" size={15} aria-hidden="true" />
            </button>
          </h2>
          <ul id={groupId} hidden={!isExpanded}>{items.map(({ label: itemLabel, path, icon: ItemIcon }) => <li key={path}>
            <NavLink to={path} end onClick={onNavigate} className={({ isActive }) => `portal-nav-link${isActive ? ' is-active' : ''}`}><ItemIcon size={17} aria-hidden="true" /><span>{itemLabel}</span></NavLink>
          </li>)}</ul>
        </section>;
      })}
    </nav>
    <div className="portal-sidebar-note">HireD · Company Portal</div>
  </div>;
}
