export interface Company {
  id: string;
  name: string;
  code: string;
  contactPerson: string;
  email: string;
  phone: string;
  activeOrdersCount: number;
  status: 'ACTIVE' | 'INACTIVE' | 'PENDING_VERIFICATION';
}
