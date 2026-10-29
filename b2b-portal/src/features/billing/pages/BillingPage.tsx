import {
  CheckCircle2,
  Eye,
  FileSpreadsheet,
  FileText,
  LoaderCircle,
  Receipt,
  RefreshCw,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { billingService } from '../services/billing.service';
import { MonthlyStatement, StatementDetails } from '../types';
import '../../../assets/orders-list.css';

const MONTH_NAMES = [
  '',
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function BillingPage() {
  const [statements, setStatements] = useState<MonthlyStatement[]>([]);
  const [loading, setLoading] = useState(true);
  const [isConsolidating, setIsConsolidating] = useState(false);
  const [selectedStatement, setSelectedStatement] = useState<StatementDetails | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const fetchStatements = async () => {
    try {
      setLoading(true);
      const data = await billingService.getMyStatements();
      setStatements(data);
    } catch (err: any) {
      console.error('Failed to load statements:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatements();
  }, []);

  const handleConsolidate = async () => {
    try {
      setIsConsolidating(true);
      const now = new Date();
      await billingService.consolidateMonth(now.getMonth() + 1, now.getFullYear());
      setToastMessage('Current month statement consolidated successfully with all completed dispatches!');
      setTimeout(() => setToastMessage(null), 4000);
      await fetchStatements();
    } catch (err: any) {
      console.error('Consolidation failed:', err);
      setToastMessage('Consolidation failed. Please try again.');
      setTimeout(() => setToastMessage(null), 4000);
    } finally {
      setIsConsolidating(false);
    }
  };

  const handleViewDetails = async (id: number) => {
    try {
      const details = await billingService.getStatementDetails(id);
      setSelectedStatement(details);
    } catch (err: any) {
      console.error('Failed to load statement details:', err);
    }
  };

  // Calculations for stats
  const totalBilled = statements.reduce((acc, s) => acc + Number(s.net_amount || 0), 0);
  const totalTrips = statements.reduce((acc, s) => acc + Number(s.total_trips || 0), 0);
  const verifiedCount = statements.filter((s) => s.status === 'verified').length;

  return (
    <div className="orders-page" style={{ padding: '24px', maxWidth: '1280px', margin: '0 auto' }}>
      {toastMessage && (
        <div
          style={{
            position: 'fixed',
            top: '24px',
            right: '24px',
            zIndex: 9999,
            backgroundColor: 'var(--tertiary, #10b981)',
            color: '#ffffff',
            padding: '12px 20px',
            borderRadius: '8px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            fontSize: '14px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <CheckCircle2 size={18} />
          {toastMessage}
        </div>
      )}

      {/* Header */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
          marginBottom: '24px',
        }}
      >
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 700, color: 'var(--on-surface)', margin: 0 }}>
            Monthly Statements & Billing
          </h1>
          <p style={{ fontSize: '14px', color: 'var(--on-surface-variant)', marginTop: '4px', margin: 0 }}>
            Consolidated month-end statements, itemized trip accounting, and corporate settlement audits
          </p>
        </div>

        <button
          onClick={handleConsolidate}
          disabled={isConsolidating}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 18px',
            borderRadius: '10px',
            backgroundColor: 'var(--primary, #0284c7)',
            color: '#ffffff',
            fontSize: '13px',
            fontWeight: 600,
            border: 'none',
            cursor: isConsolidating ? 'not-allowed' : 'pointer',
            opacity: isConsolidating ? 0.7 : 1,
            transition: 'all 0.15s ease',
          }}
        >
          {isConsolidating ? <LoaderCircle size={16} className="spin" /> : <Sparkles size={16} />}
          Consolidate Month-End
        </button>
      </div>

      {/* Metric Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '16px',
          marginBottom: '28px',
        }}
      >
        <div
          style={{
            backgroundColor: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: '14px',
            padding: '18px 20px',
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
          }}
        >
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              backgroundColor: 'rgba(2, 132, 199, 0.12)',
              color: 'var(--primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <TrendingUp size={22} />
          </div>
          <div>
            <div style={{ fontSize: '12px', color: 'var(--on-surface-variant)', fontWeight: 600 }}>
              TOTAL BILLED (LIFETIME)
            </div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: 'var(--on-surface)', marginTop: '2px' }}>
              ₹{totalBilled.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
          </div>
        </div>

        <div
          style={{
            backgroundColor: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: '14px',
            padding: '18px 20px',
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
          }}
        >
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              backgroundColor: 'rgba(16, 185, 129, 0.12)',
              color: 'var(--tertiary, #10b981)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Receipt size={22} />
          </div>
          <div>
            <div style={{ fontSize: '12px', color: 'var(--on-surface-variant)', fontWeight: 600 }}>
              CONSOLIDATED TRIPS
            </div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: 'var(--on-surface)', marginTop: '2px' }}>
              {totalTrips} Trips
            </div>
          </div>
        </div>

        <div
          style={{
            backgroundColor: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: '14px',
            padding: '18px 20px',
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
          }}
        >
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              backgroundColor: 'rgba(139, 92, 246, 0.12)',
              color: '#8b5cf6',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <CheckCircle2 size={22} />
          </div>
          <div>
            <div style={{ fontSize: '12px', color: 'var(--on-surface-variant)', fontWeight: 600 }}>
              VERIFIED STATEMENTS
            </div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: 'var(--on-surface)', marginTop: '2px' }}>
              {verifiedCount} of {statements.length}
            </div>
          </div>
        </div>
      </div>

      {/* Statements Table Card */}
      <div
        style={{
          backgroundColor: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: '16px',
          overflow: 'hidden',
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
        }}
      >
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileSpreadsheet size={18} color="var(--primary)" />
            <span style={{ fontSize: '15px', fontWeight: 700, color: 'var(--on-surface)' }}>
              Monthly Statement Ledger
            </span>
          </div>
          <button
            onClick={fetchStatements}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--on-surface-variant)',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '12px',
              fontWeight: 600,
            }}
          >
            <RefreshCw size={14} /> Refresh
          </button>
        </div>

        {loading ? (
          <div style={{ padding: '60px', textAlign: 'center', color: 'var(--on-surface-variant)' }}>
            <LoaderCircle size={28} className="spin" style={{ margin: '0 auto 12px' }} />
            <div>Loading monthly statements...</div>
          </div>
        ) : statements.length === 0 ? (
          <div style={{ padding: '60px 20px', textAlign: 'center', color: 'var(--on-surface-variant)' }}>
            <FileText size={48} style={{ opacity: 0.35, margin: '0 auto 16px' }} />
            <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--on-surface)', margin: '0 0 6px' }}>
              No Statements Consolidated Yet
            </h3>
            <p style={{ fontSize: '13px', maxWidth: '400px', margin: '0 auto 18px', lineHeight: 1.5 }}>
              Statements aggregate all completed dispatches, fare totals, and verified expense claims for each monthly billing cycle.
            </p>
            <button
              onClick={handleConsolidate}
              disabled={isConsolidating}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '9px 16px',
                borderRadius: '8px',
                backgroundColor: 'var(--primary)',
                color: '#ffffff',
                fontSize: '13px',
                fontWeight: 600,
                border: 'none',
                cursor: 'pointer',
              }}
            >
              <Sparkles size={15} /> Consolidate Current Period
            </button>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ backgroundColor: 'var(--surface-variant)', borderBottom: '1px solid var(--border)' }}>
                  <th style={{ padding: '12px 18px', fontSize: '12px', fontWeight: 600, color: 'var(--on-surface-variant)' }}>
                    BILLING PERIOD
                  </th>
                  <th style={{ padding: '12px 18px', fontSize: '12px', fontWeight: 600, color: 'var(--on-surface-variant)' }}>
                    COMPLETED TRIPS
                  </th>
                  <th style={{ padding: '12px 18px', fontSize: '12px', fontWeight: 600, color: 'var(--on-surface-variant)' }}>
                    FREIGHT FARES
                  </th>
                  <th style={{ padding: '12px 18px', fontSize: '12px', fontWeight: 600, color: 'var(--on-surface-variant)' }}>
                    ROUTE EXPENSES
                  </th>
                  <th style={{ padding: '12px 18px', fontSize: '12px', fontWeight: 600, color: 'var(--on-surface-variant)' }}>
                    NET PAYABLE
                  </th>
                  <th style={{ padding: '12px 18px', fontSize: '12px', fontWeight: 600, color: 'var(--on-surface-variant)' }}>
                    STATUS
                  </th>
                  <th style={{ padding: '12px 18px', fontSize: '12px', fontWeight: 600, color: 'var(--on-surface-variant)', textAlign: 'right' }}>
                    ACTIONS
                  </th>
                </tr>
              </thead>
              <tbody>
                {statements.map((stmt) => {
                  const statusStyles: Record<string, { bg: string; text: string; label: string }> = {
                    draft: { bg: 'rgba(2, 132, 199, 0.1)', text: 'var(--primary)', label: 'Draft Consolidated' },
                    pending_verification: { bg: 'rgba(245, 158, 11, 0.1)', text: '#d97706', label: 'Pending Verification' },
                    pending_second_verification: { bg: 'rgba(245, 158, 11, 0.1)', text: '#d97706', label: 'Pending 2nd Admin' },
                    verified: { bg: 'rgba(16, 185, 129, 0.1)', text: 'var(--tertiary, #10b981)', label: '✓ Dual-Verified' },
                    published: { bg: 'rgba(13, 148, 136, 0.1)', text: '#0d9488', label: 'Published' },
                    sent: { bg: 'rgba(139, 92, 246, 0.1)', text: '#8b5cf6', label: 'Settled & Sent' },
                  };
                  const statusItem = statusStyles[stmt.status] || { bg: 'rgba(100, 116, 139, 0.1)', text: '#64748b', label: stmt.status };

                  return (
                    <tr
                      key={stmt.id}
                      style={{
                        borderBottom: '1px solid var(--border)',
                        transition: 'background-color 0.15s ease',
                      }}
                    >
                      <td style={{ padding: '14px 18px' }}>
                        <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--on-surface)' }}>
                          {MONTH_NAMES[stmt.month]} {stmt.year}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--on-surface-variant)', marginTop: '2px' }}>
                          ID: #STM-{String(stmt.id).padStart(4, '0')}
                        </div>
                      </td>

                      <td style={{ padding: '14px 18px' }}>
                        <span
                          style={{
                            fontWeight: 600,
                            fontSize: '13px',
                            backgroundColor: 'var(--surface-variant)',
                            padding: '4px 10px',
                            borderRadius: '20px',
                          }}
                        >
                          {stmt.total_trips} Dispatches
                        </span>
                      </td>

                      <td style={{ padding: '14px 18px', fontSize: '13px', fontWeight: 600, fontFamily: 'monospace' }}>
                        ₹{Number(stmt.total_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>

                      <td style={{ padding: '14px 18px', fontSize: '13px', fontWeight: 600, fontFamily: 'monospace' }}>
                        ₹{Number(stmt.total_expenses).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>

                      <td style={{ padding: '14px 18px' }}>
                        <span
                          style={{
                            fontSize: '14px',
                            fontWeight: 800,
                            color: 'var(--on-surface)',
                            fontFamily: 'monospace',
                          }}
                        >
                          ₹{Number(stmt.net_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </span>
                      </td>

                      <td style={{ padding: '14px 18px' }}>
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '3px 9px',
                            borderRadius: '12px',
                            backgroundColor: statusItem.bg,
                            color: statusItem.text,
                            display: 'inline-block',
                          }}
                        >
                          {statusItem.label}
                        </span>
                      </td>

                      <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                        <button
                          onClick={() => handleViewDetails(stmt.id)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '6px 12px',
                            borderRadius: '8px',
                            border: '1px solid var(--border)',
                            backgroundColor: 'var(--surface)',
                            color: 'var(--primary)',
                            fontSize: '12px',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          <Eye size={14} /> View Dossier
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Statement Dossier Modal */}
      {selectedStatement && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            backdropFilter: 'blur(3px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            style={{
              backgroundColor: 'var(--surface)',
              borderRadius: '20px',
              maxWidth: '900px',
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.2)',
              border: '1px solid var(--border)',
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '20px 24px',
                borderBottom: '1px solid var(--border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <FileSpreadsheet size={20} color="var(--primary)" />
                  <h2 style={{ fontSize: '18px', fontWeight: 800, margin: 0, color: 'var(--on-surface)' }}>
                    Statement Dossier • {MONTH_NAMES[selectedStatement.month]} {selectedStatement.year}
                  </h2>
                </div>
                <div style={{ fontSize: '12px', color: 'var(--on-surface-variant)', marginTop: '4px' }}>
                  Statement Ref: #STM-{String(selectedStatement.id).padStart(4, '0')} • Status: {selectedStatement.status.toUpperCase()}
                </div>
              </div>
              <button
                onClick={() => setSelectedStatement(null)}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'var(--on-surface-variant)',
                  padding: '4px',
                }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '24px' }}>
              {/* Summary KPIs */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                  gap: '12px',
                  backgroundColor: 'var(--surface-variant)',
                  borderRadius: '12px',
                  padding: '16px',
                  marginBottom: '24px',
                }}
              >
                <div>
                  <div style={{ fontSize: '11px', color: 'var(--on-surface-variant)', fontWeight: 600 }}>TOTAL DISPATCHES</div>
                  <div style={{ fontSize: '18px', fontWeight: 800, color: 'var(--on-surface)', marginTop: '2px' }}>
                    {selectedStatement.total_trips} Trips
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '11px', color: 'var(--on-surface-variant)', fontWeight: 600 }}>FREIGHT FARES</div>
                  <div style={{ fontSize: '18px', fontWeight: 800, color: 'var(--on-surface)', marginTop: '2px', fontFamily: 'monospace' }}>
                    ₹{Number(selectedStatement.total_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '11px', color: 'var(--on-surface-variant)', fontWeight: 600 }}>DRIVER SHARE</div>
                  <div style={{ fontSize: '18px', fontWeight: 800, color: 'var(--secondary, #0284c7)', marginTop: '2px', fontFamily: 'monospace' }}>
                    ₹{Number(selectedStatement.total_driver_share || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '11px', color: 'var(--on-surface-variant)', fontWeight: 600 }}>PLATFORM SHARE</div>
                  <div style={{ fontSize: '18px', fontWeight: 800, color: 'var(--primary, #2563eb)', marginTop: '2px', fontFamily: 'monospace' }}>
                    ₹{Number(selectedStatement.total_platform_share || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '11px', color: 'var(--on-surface-variant)', fontWeight: 600 }}>ROUTE EXPENSES</div>
                  <div style={{ fontSize: '18px', fontWeight: 800, color: 'var(--on-surface)', marginTop: '2px', fontFamily: 'monospace' }}>
                    ₹{Number(selectedStatement.total_expenses).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '11px', color: 'var(--on-surface-variant)', fontWeight: 600 }}>NET PAYABLE</div>
                  <div style={{ fontSize: '18px', fontWeight: 800, color: 'var(--primary)', marginTop: '2px', fontFamily: 'monospace' }}>
                    ₹{Number(selectedStatement.net_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                </div>
              </div>

              {/* Dual Verification Audit Trail */}
              <div style={{ marginBottom: '24px' }}>
                <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--on-surface)', marginBottom: '8px' }}>
                  Dual Administrative Verification Audit
                </div>
                {selectedStatement.verifications.length === 0 ? (
                  <div style={{ fontSize: '12px', color: 'var(--on-surface-variant)', fontStyle: 'italic' }}>
                    Pending initial administrative review. Dual verification is required prior to statement settlement.
                  </div>
                ) : (
                  <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                    {selectedStatement.verifications.map((v, i) => (
                      <div
                        key={v.id}
                        style={{
                          flex: 1,
                          minWidth: '220px',
                          padding: '10px 14px',
                          borderRadius: '10px',
                          border: '1px solid var(--border)',
                          backgroundColor: 'var(--surface)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, color: 'var(--tertiary)' }}>
                          <CheckCircle2 size={14} /> Verification Step {i + 1}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--on-surface-variant)', marginTop: '2px' }}>
                          Verified by Admin #{v.verified_by} on {new Date(v.verified_at).toLocaleDateString('en-IN')}
                        </div>
                        {v.comments && (
                          <div style={{ fontSize: '11px', marginTop: '4px', color: 'var(--on-surface)' }}>
                            "{v.comments}"
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Itemized Trips Breakdown */}
              <div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--on-surface)', marginBottom: '8px' }}>
                  Consolidated Trip Dispatches ({selectedStatement.trips.length})
                </div>

                {selectedStatement.trips.length === 0 ? (
                  <div style={{ fontSize: '12px', color: 'var(--on-surface-variant)', fontStyle: 'italic', padding: '16px 0' }}>
                    No completed trips recorded in this period.
                  </div>
                ) : (
                  <div style={{ border: '1px solid var(--border)', borderRadius: '10px', overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                      <thead>
                        <tr style={{ backgroundColor: 'var(--surface-variant)', borderBottom: '1px solid var(--border)' }}>
                          <th style={{ padding: '8px 12px', fontWeight: 600 }}>TRIP #</th>
                          <th style={{ padding: '8px 12px', fontWeight: 600 }}>ORDER #</th>
                          <th style={{ padding: '8px 12px', fontWeight: 600 }}>ROUTE</th>
                          <th style={{ padding: '8px 12px', fontWeight: 600 }}>VEHICLE</th>
                          <th style={{ padding: '8px 12px', fontWeight: 600 }}>FARE</th>
                          <th style={{ padding: '8px 12px', fontWeight: 600 }}>DRIVER SHARE</th>
                          <th style={{ padding: '8px 12px', fontWeight: 600 }}>PLATFORM SHARE</th>
                          <th style={{ padding: '8px 12px', fontWeight: 600 }}>EXPENSES</th>
                          <th style={{ padding: '8px 12px', fontWeight: 600 }}>COMPLETED AT</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedStatement.trips.map((t) => {
                          const tripExpenses = (t.expenses || []).reduce((acc, curr) => acc + Number(curr.amount || 0), 0);
                          return (
                            <tr key={t.id} style={{ borderBottom: '1px solid var(--border)' }}>
                              <td style={{ padding: '10px 12px', fontWeight: 700 }}>
                                <Link
                                  to={`/trips/${t.trip_number || t.id}`}
                                  target="_blank"
                                  style={{ color: 'var(--primary)', textDecoration: 'none' }}
                                >
                                  {t.trip_number || `#${t.id}`}
                                </Link>
                              </td>
                              <td style={{ padding: '10px 12px', color: 'var(--on-surface-variant)' }}>
                                {t.order_number || '—'}
                              </td>
                              <td style={{ padding: '10px 12px', maxWidth: '200px' }}>
                                <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {t.pickup_location?.split(',')[0]} → {t.drop_location?.split(',')[0]}
                                </div>
                              </td>
                              <td style={{ padding: '10px 12px', textTransform: 'capitalize' }}>
                                {t.vehicle_type || 'Commercial'}
                              </td>
                              <td style={{ padding: '10px 12px', fontWeight: 600, fontFamily: 'monospace' }}>
                                ₹{Number(t.statement_trip_amount || t.trip_amount || 0).toLocaleString('en-IN')}
                              </td>
                              <td style={{ padding: '10px 12px', fontWeight: 600, fontFamily: 'monospace', color: 'var(--secondary, #0284c7)' }}>
                                ₹{Number(t.driver_share_amount || 0).toLocaleString('en-IN')}
                                <div style={{ fontSize: '10px', color: 'var(--on-surface-variant)' }}>{(t.applied_rate ?? t.driver_share_percent) || 30}%</div>
                              </td>
                              <td style={{ padding: '10px 12px', fontWeight: 600, fontFamily: 'monospace', color: 'var(--primary, #2563eb)' }}>
                                ₹{Number(t.platform_share_amount || 0).toLocaleString('en-IN')}
                                <div style={{ fontSize: '10px', color: 'var(--on-surface-variant)' }}>{t.platform_share_percent || (100 - Number((t.applied_rate ?? t.driver_share_percent) || 30))}%</div>
                              </td>
                              <td style={{ padding: '10px 12px', fontWeight: 600, fontFamily: 'monospace' }}>
                                ₹{tripExpenses.toLocaleString('en-IN')}
                              </td>
                              <td style={{ padding: '10px 12px', color: 'var(--on-surface-variant)' }}>
                                {t.end_time ? new Date(t.end_time).toLocaleDateString('en-IN') : 'Completed'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div
              style={{
                padding: '16px 24px',
                borderTop: '1px solid var(--border)',
                display: 'flex',
                justifyContent: 'flex-end',
              }}
            >
              <button
                onClick={() => setSelectedStatement(null)}
                style={{
                  padding: '8px 18px',
                  borderRadius: '8px',
                  backgroundColor: 'var(--surface-variant)',
                  border: '1px solid var(--border)',
                  color: 'var(--on-surface)',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Close Dossier
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
