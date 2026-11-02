import React, { useEffect, useState, useMemo } from 'react';
import { Modal } from '../../../components/common/Modal';
import { Button } from '../../../components/common/Button';
import { statementsApi } from '../services/statementsApi';
import { companiesApi } from '../../companies/services/companiesApi';
import { Company } from '../../companies/types';
import { MonthlyStatement } from '../types';

const MONTHS = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
];

interface ConsolidateStatementModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (statement: MonthlyStatement) => void;
  existingStatements?: MonthlyStatement[];
}

export const ConsolidateStatementModal: React.FC<ConsolidateStatementModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  existingStatements,
}) => {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState<number>(1);
  const now = new Date();
  const [month, setMonth] = useState<number>(now.getMonth() + 1);
  const [year, setYear] = useState<number>(now.getFullYear());
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [statements, setStatements] = useState<MonthlyStatement[]>(existingStatements || []);

  const LOCKED_STATUSES = ['pending_second_verification', 'verified', 'published', 'sent'];

  useEffect(() => {
    if (existingStatements && existingStatements.length > 0) {
      setStatements(existingStatements);
    } else if (isOpen) {
      statementsApi
        .getAllStatements()
        .then((list) => {
          if (list) setStatements(list);
        })
        .catch((err) => console.warn('Could not load statements for validation:', err));
    }
  }, [isOpen, existingStatements]);

  const matchedStatement = useMemo(() => {
    return statements.find(
      (s) =>
        Number(s.company_id) === Number(selectedCompanyId) &&
        Number(s.month) === Number(month) &&
        Number(s.year) === Number(year)
    );
  }, [statements, selectedCompanyId, month, year]);

  const isPeriodLocked = useMemo(() => {
    if (!matchedStatement) return false;
    return LOCKED_STATUSES.includes(matchedStatement.status);
  }, [matchedStatement]);

  useEffect(() => {
    if (isOpen) {
      companiesApi
        .getAll()
        .then((list) => {
          if (list && list.length > 0) {
            setCompanies(list);
            setSelectedCompanyId(Number(list[0].id));
          }
        })
        .catch((err) => console.warn('Could not load companies for statement:', err));
    }
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPeriodLocked) {
      setError('Statement has already been verified or published and cannot be re-generated.');
      return;
    }
    try {
      setSubmitting(true);
      setError(null);
      const statement = await statementsApi.consolidateStatement({
        company_id: selectedCompanyId,
        month,
        year,
      });
      onSuccess(statement);
      onClose();
    } catch (err: any) {
      console.error('Consolidation failed:', err);
      setError(err.message || 'Failed to consolidate monthly statement.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Generate Monthly Statement"
      subtitle="Aggregate completed dispatches & calculate billing ledger"
      titleIcon={
        <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
          <span className="material-symbols-outlined text-[20px]">auto_fix_high</span>
        </div>
      }
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-error-container text-on-error-container text-xs flex items-center gap-2">
            <span className="material-symbols-outlined text-error text-[18px]">error</span>
            <span>{error}</span>
          </div>
        )}

        {/* Company Selector */}
        <div className="space-y-1.5">
          <label className="font-label-md text-xs font-bold text-on-surface block">
            Target Enterprise Client
          </label>
          <select
            value={selectedCompanyId}
            onChange={(e) => setSelectedCompanyId(Number(e.target.value))}
            className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-surface text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
          >
            {companies.length > 0 ? (
              companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.email})
                </option>

              ))
            ) : (
              <option value={1}>Apex Logistics Ltd (partner@apexlogistics.com)</option>
            )}
          </select>
        </div>

        {/* Month Selector */}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="font-label-md text-xs font-bold text-on-surface block">
              Billing Month
            </label>
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-surface text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            >
              {MONTHS.map((m) => {
                const monthStmt = statements.find(
                  (s) =>
                    Number(s.company_id) === Number(selectedCompanyId) &&
                    Number(s.year) === Number(year) &&
                    Number(s.month) === Number(m.value)
                );
                const isLocked = Boolean(monthStmt && LOCKED_STATUSES.includes(monthStmt.status));
                const statusLabel = monthStmt?.status?.replace(/_/g, ' ');
                return (
                  <option key={m.value} value={m.value} disabled={isLocked}>
                    {m.label} {isLocked ? `(Locked - ${statusLabel})` : ''}
                  </option>
  
                );
              })}




            </select>
          </div>

          <div className="space-y-1.5">
            <label className="font-label-md text-xs font-bold text-on-surface block">
              Billing Year
            </label>
            <input
              type="number"
              min={2020}
              max={2035}
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-surface text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary font-mono"
            />
          </div>
        </div>

        {isPeriodLocked && (
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2.5">
            <span className="material-symbols-outlined text-[20px] text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
              lock
            </span>
            <div className="space-y-1">
              <p className="font-bold">Billing Cycle Immutable & Locked</p>
              <p className="opacity-90">
                A statement for this company and billing cycle ({MONTHS.find((m) => m.value === month)?.label} {year}) has already been{' '}
                <strong className="underline uppercase tracking-wider">{matchedStatement?.status?.replace(/_/g, ' ')}</strong>.
              </p>
              <p className="text-[11px] opacity-80">
                Statements that have completed verification or publication are immutable and cannot be re-generated. Please select an unverified period or revision state.
              </p>
            </div>
          </div>
        )}

        <div className="p-3 rounded-xl bg-surface-variant/40 border border-border text-xs text-on-surface-variant flex items-start gap-2.5">
          <span className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5">
            info
          </span>
          <div>
            Generating a statement scans all completed trips for the selected company and period, calculates freight fares, driver commissions, and platform share margins into a new <strong>Draft</strong> statement ready for administrative review.
          </div>
        </div>

        <div className="pt-2 flex items-center justify-end gap-2.5">
          <Button variant="secondary" size="md" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="md"
            isLoading={submitting}
            disabled={isPeriodLocked || submitting}
            leftIcon={<span className="material-symbols-outlined text-[18px]">play_arrow</span>}
            title={isPeriodLocked ? 'Statement has already been verified or published and cannot be re-generated.' : 'Generate Statement'}
          >
            {isPeriodLocked ? 'Billing Cycle Locked' : 'Generate Statement'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
