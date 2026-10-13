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
    { label: 'Settlements', path: '/billing/statements', icon: Receipt },
    { label: 'My Invoices', path: '/billing/invoices', icon: ListChecks },
  ] },
  { label: 'Account', icon: Building2, description: 'Your company profile and compliance documents.', items: [
    { label: 'Company Profile', path: '/profile', icon: Building2 },
    { label: 'Company Documents', path: '/documents', icon: Files },
  ] },
];

export function getNavigationEntry(path: string) {
  const group = companyNavigation.find(section => section.items.some(item => item.path === path)) || companyNavigation[0];
  return { group, item: group.items.find(item => item.path === path) || group.items[0] };
}
