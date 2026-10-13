import { Building2, ClipboardList, Files, FileText, LayoutDashboard, ListChecks, MapPinned, Package, PackageSearch, Plus, Receipt, Route, ScrollText, type LucideIcon } from 'lucide-react';

export interface NavigationItem { label: string; path: string; icon: LucideIcon }
export interface NavigationGroup { label: string; icon: LucideIcon; description: string; items: NavigationItem[] }

export const companyNavigation: NavigationGroup[] = [
  { label: 'Dashboard', icon: LayoutDashboard, description: 'Your company workspace.', items: [
    { label: 'Company Dashboard', path: '/', icon: LayoutDashboard },
  ] },
  { label: 'Orders', icon: Package, description: 'Create and keep track of your transport orders.', items: [
    { label: 'Create Order', path: '/orders/create', icon: Plus },
    { label: 'My Orders', path: '/orders', icon: ClipboardList },
    { label: 'Order Details', path: '/orders/details', icon: PackageSearch },
  ] },
  { label: 'Trips', icon: Route, description: 'Find your trips, details, and trip reports.', items: [
    { label: 'My Trips', path: '/trips', icon: Route },
    { label: 'Trip Details', path: '/trips/details', icon: MapPinned },
    { label: 'Trip Report', path: '/trips/report', icon: ScrollText },
  ] },
  { label: 'Billing', icon: Receipt, description: 'View your company statements and invoices.', items: [
    { label: 'My Statements', path: '/billing/statements', icon: Receipt },
    { label: 'Statement Details', path: '/billing/statements/details', icon: FileText },
    { label: 'My Invoices', path: '/billing/invoices', icon: ListChecks },
    { label: 'Invoice Details', path: '/billing/invoices/details', icon: FileText },
  ] },
];

const profileNavigation: NavigationGroup = {
  label: 'Account', icon: Building2, description: 'Your company profile and documents.', items: [
    { label: 'Company Profile', path: '/profile', icon: Building2 },
    { label: 'Company Documents', path: '/documents', icon: Files },
  ],
};

export function getNavigationEntry(path: string) {
  const accountItem = profileNavigation.items.find(item => item.path === path);
  if (accountItem) return { group: profileNavigation, item: accountItem };
  const group = companyNavigation.find(section => section.items.some(item => item.path === path)) || companyNavigation[0];
  return { group, item: group.items.find(item => item.path === path) || group.items[0] };
}
