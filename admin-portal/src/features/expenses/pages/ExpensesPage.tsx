import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageContainer } from '../../../components/layout/PageContainer';
import { Button } from '../../../components/common/Button';
import { DataTable, Column } from '../../../components/common/DataTable';
import { Pagination } from '../../../components/common/Pagination';
import { EmptyState } from '../../../components/common/EmptyState';
import { ExpenseCategoryBadge } from '../components/ExpenseCategoryBadge';
import { expensesApi } from '../services/expensesApi';
import { AdminExpense, ExpenseType, ExpenseStatus } from '../types';

function formatExpenseDate(dateStr?: string | Date | null): string {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const date = `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
      const hours = String(d.getHours()).padStart(2, '0');
      const mins = String(d.getMinutes()).padStart(2, '0');
      return `${date} at ${hours}:${mins}`;
    }
  } catch {
    // fallback
  }
  return String(dateStr).slice(0, 10);
}

export const ExpensesPage: React.FC = () => {
  const navigate = useNavigate();

  const [expenses, setExpenses] = useState<AdminExpense[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ExpenseType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ExpenseStatus>('all');

  // Pagination
  const PAGE_SIZE = 8;
  const [currentPage, setCurrentPage] = useState(1);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [categoryFilter, statusFilter, debouncedSearch]);

  const loadExpenses = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await expensesApi.getAll();
      setExpenses(data);
    } catch (err: any) {
      console.error('Failed to load expenses:', err);
      setError(err?.message || 'Failed to load operational expenses from server.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  // KPI Metrics Calculation
  const metrics = useMemo(() => {
    const total = expenses.length;
    let totalAmount = 0;
    let fuelTotal = 0;
    let fuelCount = 0;
    let tollTotal = 0;
    let tollCount = 0;
    let parkingTotal = 0;
    let parkingCount = 0;
    let otherTotal = 0;
    let otherCount = 0;
    let reimbursedTotal = 0;
    let reimbursedCount = 0;
    let pendingTotal = 0;
    let pendingCount = 0;

    expenses.forEach((e) => {
      const amt = Number(e.amount) || 0;
      totalAmount += amt;

      const type = (e.expense_type || '').toLowerCase();
      if (type === 'fuel') {
        fuelTotal += amt;
        fuelCount++;
      } else if (type === 'toll') {
        tollTotal += amt;
        tollCount++;
      } else if (type === 'parking') {
        parkingTotal += amt;
        parkingCount++;
      } else {
        otherTotal += amt;
        otherCount++;
      }

      if (e.status === 'reimbursed') {
        reimbursedTotal += amt;
        reimbursedCount++;
      } else {
        pendingTotal += amt;
        pendingCount++;
      }
    });

    return {
      total,
      totalAmount,
      fuelTotal,
      fuelCount,
      tollTotal,
      tollCount,
      parkingTotal,
      parkingCount,
      otherTotal,
      otherCount,
      reimbursedTotal,
      reimbursedCount,
      pendingTotal,
      pendingCount,
    };
  }, [expenses]);

  // Filtered & Searched Expenses
  const filteredExpenses = useMemo(() => {
    return expenses.filter((exp) => {
      // Category match
      if (categoryFilter !== 'all') {
        if ((exp.expense_type || '').toLowerCase() !== categoryFilter) {
          return false;
        }
      }

      // Status match
      if (statusFilter !== 'all') {
        const expStatus = exp.status || 'pending';
        if (expStatus !== statusFilter) {
          return false;
        }
      }

      // Search match
      if (debouncedSearch.trim()) {
        const rawQ = debouncedSearch.toLowerCase().trim();
        const cleanQ = rawQ.startsWith('#') ? rawQ.slice(1).trim() : rawQ;
        const expId = `exp-${exp.id}`.toLowerCase();
        const tripNum = (exp.trip_number || `TRP-${exp.trip_id}`).toLowerCase();
        const orderNum = (exp.order_number || (exp.order_id ? `ORD-${exp.order_id}` : '')).toLowerCase();
        const comp = (exp.company_name || '').toLowerCase();
        const driver = (exp.driver_name || '').toLowerCase();
        const desc = (exp.description || '').toLowerCase();

        return (
          expId.includes(cleanQ) ||
          String(exp.id).includes(cleanQ) ||
          tripNum.includes(cleanQ) ||
          orderNum.includes(cleanQ) ||
          comp.includes(cleanQ) ||
          driver.includes(cleanQ) ||
          desc.includes(cleanQ)
        );
      }

      return true;
    });
  }, [expenses, categoryFilter, statusFilter, debouncedSearch]);

  // Paginated Expenses
  const totalPages = Math.ceil(filteredExpenses.length / PAGE_SIZE) || 1;
  const paginatedExpenses = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredExpenses.slice(start, start + PAGE_SIZE);
  }, [filteredExpenses, currentPage, PAGE_SIZE]);

  const columns: Column<AdminExpense>[] = [
    {
      key: 'id',
      header: 'Expense ID',
      render: (expense) => (
        <button
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/admin/expenses/${expense.id}`);
          }}
          className="font-mono font-bold text-primary hover:underline flex items-center gap-1 text-xs sm:text-sm text-left"
        >
          #EXP-{expense.id}
          <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
        </button>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (expense) => <ExpenseCategoryBadge category={expense.expense_type} />,
    },
    {
      key: 'status',
      header: 'Status',
      render: (expense) => {
        const isReimbursed = expense.status === 'reimbursed';
        return isReimbursed ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20 whitespace-nowrap">
            <span className="material-symbols-outlined text-[13px]">check_circle</span>
            Reimbursed
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20 whitespace-nowrap">
            <span className="material-symbols-outlined text-[13px]">hourglass_top</span>
            Pending
          </span>
        );
      },
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      render: (expense) => {
        const amt = Number(expense.amount) || 0;
        return (
          <div className="text-right">
            <span className="font-mono font-bold text-xs sm:text-sm text-on-surface">
              ₹{amt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
        );
      },
    },
    {
      key: 'trip',
      header: 'Associated Trip',
      render: (expense) => {
        const tripDisplay = expense.trip_number || `TRP-${expense.trip_id}`;
        return (
          <div className="space-y-0.5">
            <button
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/admin/trips/${expense.trip_id}`);
              }}
              className="text-xs font-mono font-semibold text-primary hover:underline flex items-center gap-1"
            >
              <span>#{tripDisplay}</span>
              <span className="material-symbols-outlined text-[13px]">open_in_new</span>
            </button>
            {expense.company_name && (
              <div className="text-[11px] text-on-surface-variant truncate max-w-[150px]">
                {expense.company_name}
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'driver',
      header: 'Driver',
      render: (expense) => {
        if (!expense.driver_name && !expense.driver_id) {
          return <span className="text-xs text-on-surface-variant italic">Unassigned</span>;
        }
        const initials = expense.driver_name
          ? expense.driver_name.slice(0, 2).toUpperCase()
          : 'DR';

        return (
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-primary/10 text-primary font-bold text-[10px] flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="text-xs">
              <span className="font-semibold text-on-surface">
                {expense.driver_name || `Driver #${expense.driver_id}`}
              </span>
              {expense.driver_phone && (
                <div className="text-[10px] text-on-surface-variant font-mono">
                  {expense.driver_phone}
                </div>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: 'description',
      header: 'Description',
      render: (expense) => (
        <div className="max-w-[180px] text-xs text-on-surface truncate" title={expense.description || ''}>
          {expense.description || <span className="text-on-surface-variant italic">No description</span>}
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Date Logged',
      render: (expense) => (
        <span className="text-xs text-on-surface-variant whitespace-nowrap">
          {formatExpenseDate(expense.created_at)}
        </span>
      ),
    },
    {
      key: 'receipt',
      header: 'Receipt',
      align: 'center',
      render: (expense) => {
        if (!expense.receipt_url) {
          return (
            <span className="inline-flex items-center gap-1 text-[11px] text-on-surface-variant/70 italic">
              <span className="material-symbols-outlined text-[13px]">block</span>
              None
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
            <span className="material-symbols-outlined text-[13px]">attach_file</span>
            Attached
          </span>
        );
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (expense) => (
        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          {expense.status !== 'reimbursed' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(`/admin/expenses/${expense.id}`)}
              className="text-xs text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10"
            >
              Reimburse
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/admin/expenses/${expense.id}`)}
          >
            Details
          </Button>
        </div>
      ),
    },
  ];

  return (
    <PageContainer>
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-border">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-[28px] font-headline-xl font-bold text-on-surface">
              Fleet Expenses & Reimbursements
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
              <span className="material-symbols-outlined text-[14px]">receipt_long</span>
              {metrics.total} Logged
            </span>
          </div>
          <p className="font-body-md text-on-surface-variant text-xs sm:text-[14px] mt-0.5">
            Operational disbursement audits, toll charges, fuel receipts, and 1-click driver wallet reimbursements
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={loadExpenses}
            isLoading={isLoading}
            leftIcon={<span className="material-symbols-outlined text-[18px]">refresh</span>}
          >
            Refresh
          </Button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-surface-container/60 dark:bg-surface-container/30 border border-border">
          <div className="flex items-center justify-between text-on-surface-variant">
            <span className="text-xs font-medium">Total Expenses</span>
            <span className="material-symbols-outlined text-[18px] text-primary">account_balance_wallet</span>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-on-surface mt-1 font-mono">
            ₹{metrics.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-on-surface-variant mt-0.5">
            {metrics.total} total disbursement{metrics.total === 1 ? '' : 's'}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
          <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400">
            <span className="text-xs font-semibold">Reimbursed to Wallets</span>
            <span className="material-symbols-outlined text-[18px] text-emerald-600">verified</span>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-emerald-700 dark:text-emerald-300 mt-1 font-mono">
            ₹{metrics.reimbursedTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-emerald-600/80 dark:text-emerald-400/80 mt-0.5">
            {metrics.reimbursedCount} settled claim{metrics.reimbursedCount === 1 ? '' : 's'}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20">
          <div className="flex items-center justify-between text-amber-700 dark:text-amber-400">
            <span className="text-xs font-semibold">Pending Reimbursement</span>
            <span className="material-symbols-outlined text-[18px] text-amber-600">hourglass_top</span>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-amber-700 dark:text-amber-300 mt-1 font-mono">
            ₹{metrics.pendingTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-amber-600/80 dark:text-amber-400/80 mt-0.5">
            {metrics.pendingCount} awaiting approval
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-sky-500/10 border border-sky-500/20">
          <div className="flex items-center justify-between text-sky-700 dark:text-sky-400">
            <span className="text-xs font-semibold">Fuel & Tolls</span>
            <span className="material-symbols-outlined text-[18px] text-sky-600">local_gas_station</span>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-sky-700 dark:text-sky-300 mt-1 font-mono">
            ₹{(metrics.fuelTotal + metrics.tollTotal).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-sky-600/80 dark:text-sky-400/80 mt-0.5">
            {metrics.fuelCount + metrics.tollCount} fuel & toll charges
          </div>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2">
        {/* Filters Group */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Status Filter Tabs */}
          <div className="flex items-center gap-1 bg-surface-container/50 p-1 rounded-xl border border-border">
            {(
              [
                { id: 'all', label: 'All Status' },
                { id: 'pending', label: `Pending (${metrics.pendingCount})` },
                { id: 'reimbursed', label: `Reimbursed (${metrics.reimbursedCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                  statusFilter === tab.id
                    ? 'bg-primary text-on-primary shadow-sm font-semibold'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Category Filter Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0 scrollbar-none">
            {(
              [
                { id: 'all', label: 'All Categories' },
                { id: 'fuel', label: 'Fuel' },
                { id: 'toll', label: 'Tolls' },
                { id: 'parking', label: 'Parking' },
                { id: 'other', label: 'Other' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setCategoryFilter(tab.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                  categoryFilter === tab.id
                    ? 'bg-surface-container-highest text-on-surface font-semibold border border-border'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Search Input */}
        <div className="relative min-w-[240px] sm:min-w-[280px]">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant">
            search
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search expense, trip, driver, client..."
            className="w-full pl-9 pr-8 py-1.5 rounded-xl border border-border bg-surface text-xs sm:text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
            >
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Table or Loading/Error States */}
      {error ? (
        <div className="p-8 rounded-2xl border border-error/30 bg-error/10 text-error flex flex-col items-center justify-center gap-3 text-center my-6">
          <span className="material-symbols-outlined text-4xl">error</span>
          <div className="space-y-1">
            <h3 className="font-bold text-base">Error Loading Expenses</h3>
            <p className="text-xs sm:text-sm text-error/90">{error}</p>
          </div>
          <Button variant="primary" size="sm" onClick={loadExpenses}>
            Retry Loading
          </Button>
        </div>
      ) : filteredExpenses.length === 0 && !isLoading ? (
        <EmptyState
          icon="receipt_long"
          title="No Operational Expenses Found"
          description={
            debouncedSearch || categoryFilter !== 'all' || statusFilter !== 'all'
              ? 'No expense disbursements match the selected search criteria or filter tags.'
              : 'Drivers have not yet submitted any route expense claims across active or completed trips.'
          }
          action={
            debouncedSearch || categoryFilter !== 'all' || statusFilter !== 'all' ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchQuery('');
                  setCategoryFilter('all');
                  setStatusFilter('all');
                }}
              >
                Clear All Filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          <DataTable
            data={paginatedExpenses}
            columns={columns}
            keyExtractor={(item) => String(item.id)}
            isLoading={isLoading}
            onRowClick={(item) => navigate(`/admin/expenses/${item.id}`)}
          />

          {totalPages > 1 && (
            <div className="pt-2">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={filteredExpenses.length}
                pageSize={PAGE_SIZE}
                itemLabel="claims"
                onPageChange={(page) => setCurrentPage(page)}
              />
            </div>
          )}
        </div>
      )}
    </PageContainer>
  );
};
