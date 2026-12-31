import React, { useState, useMemo } from 'react';
import { Download, Search, Printer, Sheet } from 'lucide-react';
import {
  formatRwf,
  formatDate,
  formatDateTime,
  formatPaymentMethod,
  getRoleLabel,
  getStatusBadgeClass,
  downloadCsv,
  downloadExcel,
  isWithinTimeRange,
  calculateLoanDeadline,
  isLoanOverdue,
  calculateLoanProfit,
} from '../utils/cooperative';

export default function ReportsView({
  title = 'Report',
  subtitle = 'Complete transaction history, credit requests, and downloadable CSV reports.',
  transactions = [],
  loans = [],
  auditLogs = [],
  showAuditTab = false,
  policy,
  onNotify,
}) {
  const [section, setSection] = useState('TRANSACTIONS'); // TRANSACTIONS | CREDITS | AUDIT
  const [txTimeRange, setTxTimeRange] = useState('ALL');
  const [txFrom, setTxFrom] = useState('');
  const [txTo, setTxTo] = useState('');
  const [txCategory, setTxCategory] = useState('ALL');
  const [txStatus, setTxStatus] = useState('ALL');
  const [txSearch, setTxSearch] = useState('');

  const [crTimeRange, setCrTimeRange] = useState('ALL');
  const [crFrom, setCrFrom] = useState('');
  const [crTo, setCrTo] = useState('');
  const [crStatus, setCrStatus] = useState('ALL');
  const [crMinAmt, setCrMinAmt] = useState('');
  const [crSearch, setCrSearch] = useState('');

  const filteredTx = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return transactions.filter((t) => {
      if (!isWithinTimeRange(t.date, txTimeRange, txFrom, txTo)) return false;
      if (txCategory !== 'ALL' && t.category !== txCategory) return false;
      if (txStatus !== 'ALL' && String(t.status).toUpperCase() !== txStatus) return false;
      if (q) {
        const hay = `${t.reference} ${t.memberName} ${t.memberEmail} ${t.description} ${t.channel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, txTimeRange, txFrom, txTo, txCategory, txStatus, txSearch]);

  const txTotals = useMemo(() => {
    const inflows = filteredTx.filter((t) => t.direction === 'CREDIT').reduce((s, t) => s + t.amount, 0);
    const outflows = filteredTx.filter((t) => t.direction === 'DEBIT').reduce((s, t) => s + t.amount, 0);
    return { inflows, outflows, net: inflows - outflows };
  }, [filteredTx]);

  const filteredCredits = useMemo(() => {
    const q = crSearch.trim().toLowerCase();
    const minVal = parseFloat(crMinAmt);
    return loans.filter((l) => {
      if (!isWithinTimeRange(l.appliedDate, crTimeRange, crFrom, crTo)) return false;
      if (crStatus !== 'ALL' && l.status !== crStatus) return false;
      if (!Number.isNaN(minVal) && (Number(l.principalAmount) || 0) < minVal) return false;
      if (q) {
        const hay = `LOAN-${l.id} ${l.user?.fullName || ''} ${l.user?.email || ''} ${l.purpose || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [loans, crTimeRange, crFrom, crTo, crStatus, crMinAmt, crSearch]);

  const creditTotals = useMemo(() => {
    const totalRequested = filteredCredits.reduce((s, l) => s + (Number(l.principalAmount) || 0), 0);
    const totalProfit = filteredCredits.reduce((s, l) => s + calculateLoanProfit(l), 0);
    const pendingCount = filteredCredits.filter(
      (l) => l.status === 'APPLIED' || l.status === 'UNDER_REVIEW'
    ).length;
    return { totalRequested, totalProfit, pendingCount };
  }, [filteredCredits]);

  const exportTransactions = (format = 'csv') => {
    const headers = ['Date', 'Reference', 'Member', 'Category', 'Direction', 'Channel', 'Amount (RWF)', 'Status', 'Description'];
    const rows = filteredTx.map((t) => [
        t.date ? t.date.slice(0, 10) : '',
        t.reference,
        t.memberName,
        t.category,
        t.direction,
        formatPaymentMethod(t.channel),
        t.amount,
        t.status,
        t.description,
      ]);
    const base = `ikimina_transactions_${new Date().toISOString().slice(0, 10)}`;
    if (format === 'excel') downloadExcel(`${base}.xls`, headers, rows);
    else downloadCsv(`${base}.csv`, headers, rows);
    if (onNotify) onNotify('Transactions report exported as CSV.', 'success');
  };

  const exportCredits = (format = 'csv') => {
    const headers = ['Loan ID', 'Member', 'Applied Date', 'Deadline', 'Purpose', 'Amount Requested (RWF)', 'Profit (RWF)', 'Total Repayable (RWF)', 'Repaid (RWF)', 'Status', 'Approved By'];
    const rows = filteredCredits.map((l) => {
        const due = calculateLoanDeadline(l);
        return [
          `LOAN-${l.id}`,
          l.user?.fullName || '',
          l.appliedDate ? l.appliedDate.slice(0, 10) : '',
          due ? due.toISOString().slice(0, 10) : '',
          l.purpose || '',
          l.principalAmount,
          calculateLoanProfit(l),
          l.totalRepayable || l.principalAmount * (1 + (policy?.interestRatePercent || 5) / 100),
          l.amountRepaid || 0,
          l.status,
          l.reviewedBy || '',
        ];
      });
    const base = `ikimina_credit_requests_${new Date().toISOString().slice(0, 10)}`;
    if (format === 'excel') downloadExcel(`${base}.xls`, headers, rows);
    else downloadCsv(`${base}.csv`, headers, rows);
    if (onNotify) onNotify('Credit requests report exported as CSV.', 'success');
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{title}</h1>
          <p className="page-subtitle">{subtitle}</p>
        </div>

        <div className="page-actions">
          <div className="segmented">
            <button
              type="button"
              className={`segmented-btn ${section === 'TRANSACTIONS' ? 'active' : ''}`}
              onClick={() => setSection('TRANSACTIONS')}
            >
              Transactions ({transactions.length})
            </button>
            <button
              type="button"
              className={`segmented-btn ${section === 'CREDITS' ? 'active' : ''}`}
              onClick={() => setSection('CREDITS')}
            >
              Credit Requests ({loans.length})
            </button>
            {showAuditTab && (
              <button
                type="button"
                className={`segmented-btn ${section === 'AUDIT' ? 'active' : ''}`}
                onClick={() => setSection('AUDIT')}
              >
                Audit Log ({auditLogs.length})
              </button>
            )}
          </div>

          {section === 'TRANSACTIONS' && (
            <>
            <button type="button" className="btn btn-primary" onClick={() => exportTransactions('csv')}>
              <Download size={15} />
              <span>Export CSV</span>
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => exportTransactions('excel')}><Sheet size={15} /><span>Export Excel</span></button>
            </>
          )}
          {section === 'CREDITS' && (
            <>
            <button type="button" className="btn btn-primary" onClick={() => exportCredits('csv')}>
              <Download size={15} />
              <span>Export CSV</span>
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => exportCredits('excel')}><Sheet size={15} /><span>Export Excel</span></button>
            </>
          )}
          {section === 'AUDIT' && (
            <>
            <button type="button" className="btn btn-primary" onClick={() => {
                const headers = ['ID', 'Timestamp', 'Event Type', 'Actor Email', 'Role', 'Summary', 'Reference', 'Status'];
                const rows = auditLogs.map((a) => [
                    a.id,
                    a.timestamp,
                    a.eventType,
                    a.actorEmail,
                    a.actorRole,
                    a.actionSummary,
                    a.entityReference || '',
                    a.regulatoryStatus,
                  ]);
                downloadCsv(`ikimina_audit_log_${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
                if (onNotify) onNotify('Audit log exported as CSV.', 'success');
              }}
            >
              <Download size={15} />
              <span>Export Audit CSV</span>
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => {
              const headers = ['ID', 'Timestamp', 'Event Type', 'Actor Email', 'Role', 'Summary', 'Reference', 'Status'];
              downloadExcel(`ikimina_audit_log_${new Date().toISOString().slice(0, 10)}.xls`, headers, auditLogs.map((a) => [a.id, a.timestamp, a.eventType, a.actorEmail, a.actorRole, a.actionSummary, a.entityReference || '', a.regulatoryStatus]));
              if (onNotify) onNotify('Audit log exported as Excel.', 'success');
            }}><Sheet size={15} /><span>Export Excel</span></button>
            </>
          )}
          <button type="button" className="btn btn-secondary" onClick={() => window.print()}><Printer size={15} /><span>Print report</span></button>
        </div>
      </div>

      {/* Transactions Section */}
      {section === 'TRANSACTIONS' && (
        <div className="stack-md">
          <div className="kpi-grid kpi-grid-3">
            <div className="kpi-card">
              <div className="kpi-label">Filtered Inflows</div>
              <div className="kpi-value text-success">+{formatRwf(txTotals.inflows)}</div>
              <div className="kpi-meta">{filteredTx.filter((t) => t.direction === 'CREDIT').length} credit entries</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Filtered Outflows</div>
              <div className="kpi-value text-danger">-{formatRwf(txTotals.outflows)}</div>
              <div className="kpi-meta">{filteredTx.filter((t) => t.direction === 'DEBIT').length} debit entries</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Net Movement</div>
              <div className="kpi-value">{formatRwf(txTotals.net)}</div>
              <div className="kpi-meta">{filteredTx.length} transactions shown</div>
            </div>
          </div>

          <div className="card card-flush">
            <div className="filter-bar">
              <select className="form-select" value={txTimeRange} onChange={(e) => setTxTimeRange(e.target.value)}>
                <option value="ALL">All Time</option>
                <option value="TODAY">Today</option>
                <option value="7D">Last 7 Days</option>
                <option value="30D">Last 30 Days</option>
                <option value="YEAR">This Year</option>
                <option value="CUSTOM">Custom Range</option>
              </select>

              {txTimeRange === 'CUSTOM' && (
                <>
                  <input type="date" className="form-input" value={txFrom} onChange={(e) => setTxFrom(e.target.value)} />
                  <input type="date" className="form-input" value={txTo} onChange={(e) => setTxTo(e.target.value)} />
                </>
              )}

              <select className="form-select" value={txCategory} onChange={(e) => setTxCategory(e.target.value)}>
                <option value="ALL">All Categories</option>
                <option value="SHARE_DEPOSIT">Share Deposits</option>
                <option value="SOCIAL_FUND">Social Fund</option>
                <option value="LOAN_REPAYMENT">Loan Repayments</option>
                <option value="LOAN_DISBURSEMENT">Loan Disbursements</option>
              </select>

              <select className="form-select" value={txStatus} onChange={(e) => setTxStatus(e.target.value)}>
                <option value="ALL">All Statuses</option>
                <option value="VERIFIED">Verified</option>
                <option value="PENDING">Pending</option>
                <option value="DISBURSED">Disbursed</option>
                <option value="REPAID">Repaid</option>
                <option value="REJECTED">Rejected</option>
              </select>

              <div style={{ position: 'relative', display: 'flex', alignItems: 'center', marginLeft: 'auto' }}>
                <Search size={14} className="text-muted" style={{ position: 'absolute', left: '9px' }} />
                <input
                  className="form-input"
                  style={{ paddingLeft: '30px', width: '210px' }}
                  placeholder="Search reference or name"
                  value={txSearch}
                  onChange={(e) => setTxSearch(e.target.value)}
                />
              </div>
            </div>

            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Reference</th>
                    <th>Member</th>
                    <th>Category</th>
                    <th>Channel</th>
                    <th className="col-num">Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTx.length === 0 ? (
                    <tr>
                      <td colSpan={7}>
                        <div className="empty-state">No transactions match the selected filters.</div>
                      </td>
                    </tr>
                  ) : (
                    filteredTx.map((t) => (
                      <tr key={t.id}>
                        <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(t.date)}</td>
                        <td className="mono">{t.reference}</td>
                        <td>
                          <div style={{ fontWeight: 500 }}>{t.memberName}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{t.description}</div>
                        </td>
                        <td><span className="badge badge-neutral">{t.category.replace('_', ' ')}</span></td>
                        <td>{formatPaymentMethod(t.channel)}</td>
                        <td
                          className="col-num"
                          style={{
                            fontWeight: 600,
                            color: t.direction === 'CREDIT' ? 'var(--success-text)' : 'var(--danger-text)',
                          }}
                        >
                          {t.direction === 'CREDIT' ? '+' : '-'}{formatRwf(t.amount)}
                        </td>
                        <td>
                          <span className={getStatusBadgeClass(t.status)}>
                            <span className="badge-dot" />
                            {t.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Credit Requests Section */}
      {section === 'CREDITS' && (
        <div className="stack-md">
          <div className="kpi-grid kpi-grid-3">
            <div className="kpi-card">
              <div className="kpi-label">Total Amount Requested</div>
              <div className="kpi-value">{formatRwf(creditTotals.totalRequested)}</div>
              <div className="kpi-meta">{filteredCredits.length} credit request(s)</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Total Loan Profit (Interest)</div>
              <div className="kpi-value text-success">{formatRwf(creditTotals.totalProfit)}</div>
              <div className="kpi-meta">{policy?.interestRatePercent || 5}% flat cooperative rate</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Pending Decisions</div>
              <div className="kpi-value">{creditTotals.pendingCount}</div>
              <div className="kpi-meta">Applied or under review</div>
            </div>
          </div>

          <div className="card card-flush">
            <div className="filter-bar">
              <select className="form-select" value={crTimeRange} onChange={(e) => setCrTimeRange(e.target.value)}>
                <option value="ALL">All Time</option>
                <option value="TODAY">Today</option>
                <option value="7D">Last 7 Days</option>
                <option value="30D">Last 30 Days</option>
                <option value="YEAR">This Year</option>
                <option value="CUSTOM">Custom Range</option>
              </select>

              {crTimeRange === 'CUSTOM' && (
                <>
                  <input type="date" className="form-input" value={crFrom} onChange={(e) => setCrFrom(e.target.value)} />
                  <input type="date" className="form-input" value={crTo} onChange={(e) => setCrTo(e.target.value)} />
                </>
              )}

              <select className="form-select" value={crStatus} onChange={(e) => setCrStatus(e.target.value)}>
                <option value="ALL">All Statuses</option>
                <option value="APPLIED">Applied</option>
                <option value="UNDER_REVIEW">Under Review</option>
                <option value="APPROVED">Approved</option>
                <option value="DISBURSED">Disbursed</option>
                <option value="REPAID">Repaid</option>
                <option value="REJECTED">Rejected</option>
              </select>

              <input
                type="number"
                className="form-input tabular"
                style={{ width: '150px' }}
                placeholder="Min amount (RWF)"
                value={crMinAmt}
                onChange={(e) => setCrMinAmt(e.target.value)}
              />

              <div style={{ position: 'relative', display: 'flex', alignItems: 'center', marginLeft: 'auto' }}>
                <Search size={14} className="text-muted" style={{ position: 'absolute', left: '9px' }} />
                <input
                  className="form-input"
                  style={{ paddingLeft: '30px', width: '210px' }}
                  placeholder="Search member or loan ID"
                  value={crSearch}
                  onChange={(e) => setCrSearch(e.target.value)}
                />
              </div>
            </div>

            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Loan ID</th>
                    <th>Member</th>
                    <th>Purpose</th>
                    <th>Deadline</th>
                    <th className="col-num">Amount Requested</th>
                    <th className="col-num">Profit</th>
                    <th className="col-num">Total Repayable</th>
                    <th className="col-num">Repaid</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCredits.length === 0 ? (
                    <tr>
                      <td colSpan={9}>
                        <div className="empty-state">No credit requests match the selected filters.</div>
                      </td>
                    </tr>
                  ) : (
                    filteredCredits.map((l) => {
                      const due = calculateLoanDeadline(l);
                      const overdue = isLoanOverdue(l);
                      const profit = calculateLoanProfit(l);
                      return (
                        <tr key={l.id}>
                          <td className="mono">LOAN-{l.id}</td>
                          <td>
                            <div style={{ fontWeight: 500 }}>{l.user?.fullName || '—'}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              {l.user?.phoneNumber || l.user?.email || '—'}
                            </div>
                          </td>
                          <td style={{ maxWidth: '200px' }}>{l.purpose}</td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <div>{due ? formatDate(due) : '—'}</div>
                            {overdue && <span className="badge badge-danger">Overdue</span>}
                          </td>
                          <td className="col-num" style={{ fontWeight: 600 }}>{formatRwf(l.principalAmount)}</td>
                          <td className="col-num text-warning">{formatRwf(profit)}</td>
                          <td className="col-num">{formatRwf(l.totalRepayable || l.principalAmount + profit)}</td>
                          <td className="col-num text-success">{formatRwf(l.amountRepaid || 0)}</td>
                          <td>
                            <span className={getStatusBadgeClass(l.status)}>
                              <span className="badge-dot" />
                              {l.status.replace('_', ' ')}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Audit Section (Admin / Chief) */}
      {showAuditTab && section === 'AUDIT' && (
        <div className="card card-flush">
          <div className="card-header">
            <div>
              <div className="card-title">System Audit Trail</div>
              <div className="card-subtitle">Immutable operational log for cooperative governance.</div>
            </div>
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Event Type</th>
                  <th>Actor</th>
                  <th>Summary</th>
                  <th>Reference</th>
                  <th>Compliance</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(log.timestamp)}</td>
                    <td><span className="badge badge-neutral">{log.eventType}</span></td>
                    <td>
                      <div>{log.actorEmail}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{getRoleLabel(log.actorRole)}</div>
                    </td>
                    <td style={{ maxWidth: '360px' }}>{log.actionSummary}</td>
                    <td className="mono">{log.entityReference || '—'}</td>
                    <td>
                      <span className={getStatusBadgeClass(log.regulatoryStatus)}>
                        <span className="badge-dot" />
                        {log.regulatoryStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

