export interface NavItem {
  title: string;
  path: string;
  icon: string; // Material Symbols Outlined icon name or Lucide icon
  badge?: string | number;
  badgeVariant?: 'primary' | 'secondary' | 'tertiary' | 'error' | 'warning';
  roles?: string[];
}

export interface NavSection {
  title?: string;
  items: NavItem[];
}
