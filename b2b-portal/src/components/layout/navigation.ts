import { Building2, ClipboardList, Files, LayoutDashboard, ListChecks, Package, Receipt, Route, ScrollText, type LucideIcon } from 'lucide-react';

export interface NavigationItem { label: string; path: string; icon: LucideIcon }
export interface NavigationGroup { label: string; icon: LucideIcon; description: string; items: NavigationItem[] }

export const companyNavigation: NavigationGroup[] = [
  { label: 'Dashboard', icon: LayoutDashboard, description: 'Your company workspace.', items: [
    { label: 'Dashboard', path: '/', icon: LayoutDashboard },
  ] },
  { label: 'Orders', icon: Package, description: 'Create and keep track of your transport orders.', items: [
    { label: 'Orders', path: '/orders', icon: ClipboardList },
  ] },
  { label: 'Trips', icon: Route, description: 'Find your trips and trip details.', items: [
    { label: 'Trips', path: '/trips', icon: Route },
    { label: 'Trip Reports', path: '/trips/report', icon: ScrollText },
  ] },
  { label: 'Billing', icon: Receipt, description: 'View your company statements and invoices.', items: [
    { label: 'My Statements', path: '/billing/statements', icon: Receipt },
    { label: 'My Invoices', path: '/billing/invoices', icon: ListChecks },
  ] },
  { label: 'Account', icon: Building2, description: 'Your company profile and compliance documents.', items: [
    { label: 'Company Profile', path: '/profile', icon: Building2 },
    { label: 'Company Documents', path: '/documents', icon: Files },
  ] },
];

export interface BreadcrumbItem {
  label: string;
  path?: string;
}

export function getBreadcrumbs(pathname: string): BreadcrumbItem[] {
  const path = pathname.replace(/\/+$/, '') || '/';

  if (path === '/') {
    return []; // No breadcrumbs on dashboard (clean top bar)
  }

  // Orders hierarchy
  if (path === '/orders') {
    return [{ label: 'Orders' }];
  }
  if (path === '/orders/create') {
    return [
      { label: 'Orders', path: '/orders' },
      { label: 'Create Order' },
    ];
  }
  if (/^\/orders\/[^/]+\/edit$/.test(path)) {
    return [
      { label: 'Orders', path: '/orders' },
      { label: 'Edit Order' },
    ];
  }
  if (/^\/orders\/[^/]+$/.test(path)) {
    return [
      { label: 'Orders', path: '/orders' },
      { label: 'Order Details' },
    ];
  }

  // Trips hierarchy
  if (path === '/trips') {
    return [{ label: 'Trips' }];
  }
  if (path === '/trips/report') {
    return [
      { label: 'Trips', path: '/trips' },
      { label: 'Trip Reports' },
    ];
  }
  if (/^\/trips\/[^/]+$/.test(path)) {
    return [
      { label: 'Trips', path: '/trips' },
      { label: 'Trip Details' },
    ];
  }

  // Billing
  if (path === '/billing/statements') {
    return [{ label: 'My Statements' }];
  }
  if (path === '/billing/invoices') {
    return [{ label: 'My Invoices' }];
  }

  // Profile & Documents (NO "Account" prefix)
  if (path === '/profile') {
    return [{ label: 'Company Profile' }];
  }
  if (path === '/documents') {
    return [{ label: 'Company Documents' }];
  }

  // Dynamic fallback for any nested subroutes
  const parts = path.split('/').filter(Boolean);
  return parts.map((part, index) => {
    const isLast = index === parts.length - 1;
    const label = part
      .split('-')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
    const subpath = '/' + parts.slice(0, index + 1).join('/');
    return isLast ? { label } : { label, path: subpath };
  });
}

export function getNavigationEntry(path: string) {
  const group = companyNavigation.find(section => section.items.some(item => item.path === path)) || companyNavigation[0];
  return { group, item: group.items.find(item => item.path === path) || group.items[0] };
}
