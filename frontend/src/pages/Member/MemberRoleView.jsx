import React, { useState, useMemo } from 'react';
import { Plus, CreditCard, Paperclip, ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react';
import { memberAPI } from '../../services/api';
import ContributionModal from '../../components/Modals/ContributionModal';
import LoanApplicationModal from '../../components/Modals/LoanApplicationModal';
import ReportsView from '../../components/ReportsView';
import {
  formatRwf,
  formatDate,
  formatPaymentMethod,
  getStatusBadgeClass,
  buildUnifiedTransactions,
  calculateLoanDeadline,
  isLoanOverdue,
  calculateLoanProfit,
  calculateMemberLoanEligibility,
} from '../../utils/cooperative';

export default function MemberRoleView({
  currentTab,
  onTabChange,
  currentUser,
  contributions = [],
  loans = [],
  repayments = [],
  policy,
  onRefresh,
  onLocalAddContribution,
  onLocalAddLoan,
  onLocalRepayment,
  onNotify,
}) {
  const [isContribOpen, setIsContribOpen] = useState(false);
  const [isLoanOpen, setIsLoanOpen] = useState(false);

  // Pay Installment dedicated tab state
  const [selectedLoanId, setSelectedLoanId] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('MTN_MOMO');
  const [payRef, setPayRef] = useState(() => `MOMO-REP-${Math.floor(10000 + Math.random() * 90000)}`);
  const [paying, setPaying] = useState(false);

  const sharePrice = Number(policy?.sharePriceRwf) || 5000;
  const sharesBalance = Number(currentUser?.sharesBalance) || 0;
  const sharesCount = Number(currentUser?.totalSharesCount) || 0;
  const socialFund = Number(currentUser?.socialFundBalance) || 0;
  const targetShares = 48;
  const goalPct = Math.min(100, Math.round((sharesCount / targetShares) * 100));

  const myContributions = useMemo(
    () =>
      contributions.filter(
        (c) => !c.user || c.user.email === currentUser?.email || c.user.id === currentUser?.id
      ),
    [contributions, currentUser]
  );

  const myLoans = useMemo(
    () =>
      loans.filter(
        (l) => !l.user || l.user.email === currentUser?.email || l.user.id === currentUser?.id
      ),
    [loans, currentUser]
  );

  const myRepayments = useMemo(
    () =>
      repayments.filter(
        (r) => !r.user || r.user.email === currentUser?.email || r.user.id === currentUser?.id
      ),
    [repayments, currentUser]
  );

  const myTransactions = useMemo(
    () => buildUnifiedTransactions(myContributions, myLoans, myRepayments),
    [myContributions, myLoans, myRepayments]
  );

  const eligibility = useMemo(
    () => calculateMemberLoanEligibility(currentUser, myLoans, policy),
    [currentUser, myLoans, policy]
  );

  const openPayInstallmentTab = (loan) => {
    const totalRep = Number(loan.totalRepayable) || Number(loan.principalAmount) * 1.05;
    const remaining = Math.max(0, totalRep - (Number(loan.amountRepaid) || 0));
    const defaultAmt = Math.min(Number(loan.monthlyInstallment) || remaining, remaining);
    setSelectedLoanId(loan.id);
    setPayAmount(String(Math.round(defaultAmt)));
    setPayMethod('MTN_MOMO');
    setPayRef(`MOMO-REP-${Math.floor(10000 + Math.random() * 90000)}`);
    onTabChange('pay-installment');
  };

  const activePayLoan = myLoans.find((l) => l.id === selectedLoanId) ||
    myLoans.find((l) => l.status === 'DISBURSED');

  const handleSubmitInstallment = async (e) => {
    e.preventDefault();
    if (!activePayLoan) return;

    const totalRep = Number(activePayLoan.totalRepayable) || Number(activePayLoan.principalAmount) * 1.05;
    const remaining = Math.max(0, totalRep - (Number(activePayLoan.amountRepaid) || 0));
    const numericAmt = parseFloat(payAmount);

    if (Number.isNaN(numericAmt) || numericAmt <= 0) {
      if (onNotify) onNotify('Please enter a valid payment amount greater than 0 RWF.', 'error');
      return;
    }
    if (numericAmt > remaining + 1) {
      if (onNotify) onNotify(`Amount exceeds remaining loan balance (${formatRwf(remaining)}).`, 'error');
      return;
    }

    setPaying(true);
    try {
      await memberAPI.submitRepayment(activePayLoan.id, numericAmt, payMethod, payRef.trim());
      if (onRefresh) await onRefresh();
    } catch {
      if (onLocalRepayment) onLocalRepayment(activePayLoan.id, numericAmt, payRef.trim(), payMethod);
    } finally {
      setPaying(false);
    }

    if (onNotify) {
      onNotify(`Installment of ${formatRwf(numericAmt)} recorded for LOAN-${activePayLoan.id}.`, 'success');
    }
    onTabChange('loans');
  };

  // ---------------- TAB: REPORT ----------------
  if (currentTab === 'report' || currentTab === 'reports') {
    return (
      <ReportsView
        title="My Report"
        subtitle="Filter and export your personal contributions, repayments, and credit requests."
        transactions={myTransactions}
        loans={myLoans}
        policy={policy}
        onNotify={onNotify}
      />
    );
  }

  // ---------------- TAB: PAY INSTALLMENT ----------------
  if (currentTab === 'pay-installment') {
    const totalRep = activePayLoan
      ? Number(activePayLoan.totalRepayable) || Number(activePayLoan.principalAmount) * 1.05
      : 0;
    const alreadyPaid = activePayLoan ? Number(activePayLoan.amountRepaid) || 0 : 0;
    const remaining = Math.max(0, totalRep - alreadyPaid);
    const entered = parseFloat(payAmount) || 0;
    const afterBalance = Math.max(0, remaining - entered);
    const due = activePayLoan ? calculateLoanDeadline(activePayLoan) : null;

    return (
      <div>
        <button
          type="button"
          className="breadcrumb-back"
          onClick={() => onTabChange('loans')}
        >
          <ArrowLeft size={14} />
          <span>Back to Credits &amp; Loans</span>
        </button>

        <div className="page-header">
          <div>
            <h1 className="page-title">Pay Installment</h1>
            <p className="page-subtitle">
              Enter the amount you want to repay for your active loan.
            </p>
          </div>
        </div>

        {!activePayLoan ? (
          <div className="card">
            <div className="empty-state">
              <div className="empty-state-title">No active disbursed loan</div>
              <div>You do not currently have an active loan requiring installment payments.</div>
            </div>
          </div>
        ) : (
          <div className="grid-main-side">
            <form className="card" onSubmit={handleSubmitInstallment}>
              <div className="form-grid">
                <div className="form-group form-span-2">
                  <label className="form-label">Select Active Loan</label>
                  <select
                    className="form-select"
                    value={activePayLoan.id}
                    onChange={(e) => {
                      const chosen = myLoans.find((l) => String(l.id) === e.target.value);
                      if (chosen) openPayInstallmentTab(chosen);
                    }}
                  >
                    {myLoans
                      .filter((l) => l.status === 'DISBURSED' || l.status === 'APPROVED')
                      .map((l) => (
                        <option key={l.id} value={l.id}>
                          LOAN-{l.id} — {l.purpose} (Requested {formatRwf(l.principalAmount)})
                        </option>
                      ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">
                    Amount to Pay (RWF) <span className="form-required">*</span>
                  </label>
                  <input
                    type="number"
                    min="500"
                    step="500"
                    max={Math.ceil(remaining)}
                    className="form-input tabular"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    required
                  />
                  <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setPayAmount(String(Math.round(Math.min(Number(activePayLoan.monthlyInstallment) || remaining, remaining))))}
                    >
                      Monthly ({formatRwf(Math.min(Number(activePayLoan.monthlyInstallment) || remaining, remaining))})
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setPayAmount(String(Math.ceil(remaining)))}
                    >
                      Pay Full ({formatRwf(remaining)})
                    </button>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Payment Channel</label>
                  <select
                    className="form-select"
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                  >
                    <option value="MTN_MOMO">MTN MoMo</option>
                    <option value="AIRTEL_MOMO">Airtel Money</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="CASH">Cash</option>
                  </select>
                </div>

                <div className="form-group form-span-2">
                  <label className="form-label">
                    Transaction Reference <span className="form-required">*</span>
                  </label>
                  <input
                    type="text"
                    className="form-input mono"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px', paddingTop: '16px', borderTop: '1px solid var(--border)' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => onTabChange('loans')}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={paying || remaining <= 0}>
                  <CheckCircle2 size={15} />
                  <span>{paying ? 'Processing...' : 'Confirm Payment'}</span>
                </button>
              </div>
            </form>

            <div className="card" style={{ height: 'fit-content' }}>
              <div className="card-title" style={{ marginBottom: '12px' }}>Repayment Summary</div>
              <div className="stack-sm" style={{ fontSize: '0.84rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span className="text-muted">Loan ID</span>
                  <span className="mono">LOAN-{activePayLoan.id}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span className="text-muted">Amount Requested</span>
                  <span className="tabular">{formatRwf(activePayLoan.principalAmount)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span className="text-muted">Loan Profit</span>
                  <span className="tabular text-warning">{formatRwf(calculateLoanProfit(activePayLoan))}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span className="text-muted">Deadline</span>
                  <span>{due ? formatDate(due) : '—'}</span>
                </div>
                <div style={{ borderTop: '1px solid var(--border)', margin: '4px 0' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span className="text-muted">Total Repayable</span>
                  <span className="tabular">{formatRwf(totalRep)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span className="text-muted">Already Paid</span>
                  <span className="tabular text-success">{formatRwf(alreadyPaid)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span className="text-muted">Current Remaining</span>
                  <span className="tabular" style={{ fontWeight: 600 }}>{formatRwf(remaining)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span className="text-muted">Remaining After Payment</span>
                  <span className="tabular" style={{ fontWeight: 600, color: afterBalance === 0 ? 'var(--success-text)' : 'var(--text-primary)' }}>
                    {formatRwf(afterBalance)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {currentTab === 'contributions' || currentTab === 'my-shares'
              ? 'My Shares'
              : currentTab === 'loans' || currentTab === 'credits'
              ? 'Credits & Loans'
              : `Welcome back, ${currentUser?.fullName?.split(' ')[0] || 'Member'}`}
          </h1>
          <p className="page-subtitle">
            {currentTab === 'contributions' || currentTab === 'my-shares'
              ? `Unit share price is ${formatRwf(sharePrice)}. Track verified deposits and proof receipts.`
              : currentTab === 'loans' || currentTab === 'credits'
              ? `Cumulative borrowing limit: ${eligibility.maxLoanMultiple}x your verified shares (${formatRwf(eligibility.maxTotalLoanAllowed)}).`
              : 'Summary of your cooperative savings, share equity, and credit eligibility.'}
          </p>
        </div>

        <div className="page-actions">
          {currentTab === 'loans' || currentTab === 'credits' ? (
            <button
              className="btn btn-primary"
              onClick={() => setIsLoanOpen(true)}
              disabled={!eligibility.canBorrow}
              title={!eligibility.canBorrow ? 'Maximum borrowing limit reached' : undefined}
            >
              <CreditCard size={15} />
              <span>Request Credit</span>
            </button>
          ) : (
            <button className="btn btn-primary" onClick={() => setIsContribOpen(true)}>
              <Plus size={15} />
              <span>Add Contribution</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="kpi-grid kpi-grid-3">
        <div className="kpi-card">
          <div className="kpi-label">Total Shares</div>
          <div className="kpi-value">{sharesCount}</div>
          <div className="kpi-meta">{goalPct}% of {targetShares}-share cycle goal</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Share Equity Balance</div>
          <div className="kpi-value">{formatRwf(sharesBalance)}</div>
          <div className="kpi-meta">Social fund: {formatRwf(socialFund)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Remaining Loan Limit</div>
          <div className="kpi-value">{formatRwf(eligibility.remainingAvailable)}</div>
          <div className="kpi-meta">
            Cap {formatRwf(eligibility.maxTotalLoanAllowed)} • Committed {formatRwf(eligibility.totalCommitted)}
          </div>
        </div>
      </div>

      {/* TAB: OVERVIEW */}
      {currentTab === 'dashboard' && (
        <div className="grid-main-side">
          <div className="stack-md">
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <div>
                  <div className="card-title">Share Cycle Progress</div>
                  <div className="card-subtitle">
                    {sharesCount} of {targetShares} shares completed
                  </div>
                </div>
                <span className="badge badge-success">{goalPct}%</span>
              </div>
              <div className="progress-track" style={{ height: '8px', marginBottom: '14px' }}>
                <div className="progress-fill" style={{ width: `${goalPct}%` }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  Available to borrow: <strong style={{ color: 'var(--text-primary)' }}>{formatRwf(eligibility.remainingAvailable)}</strong>
                  {eligibility.pendingLoansCount > 0 && ` (after ${eligibility.pendingLoansCount} pending request)`}
                </div>
                <button className="btn btn-secondary btn-sm" onClick={() => setIsLoanOpen(true)}>
                  Request Credit
                </button>
              </div>
            </div>

            <div className="card card-flush">
              <div className="card-header">
                <div className="card-title">Recent Contributions</div>
                <button className="btn-link" onClick={() => onTabChange('contributions')}>
                  View all
                </button>
              </div>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Reference</th>
                      <th>Date</th>
                      <th>Channel</th>
                      <th className="col-num">Amount</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {myContributions.slice(0, 5).map((c) => (
                      <tr key={c.id}>
                        <td className="mono">{c.transactionReference}</td>
                        <td>{formatDate(c.contributionDate)}</td>
                        <td>{formatPaymentMethod(c.paymentMethod)}</td>
                        <td className="col-num text-success" style={{ fontWeight: 600 }}>
                          +{formatRwf(c.amount)}
                        </td>
                        <td><span className={getStatusBadgeClass(c.status)}>{c.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="card card-flush" style={{ height: 'fit-content' }}>
            <div className="card-header">
              <div className="card-title">My Credit Requests</div>
              <button className="btn-link" onClick={() => onTabChange('loans')}>
                View all
              </button>
            </div>
            {myLoans.length === 0 ? (
              <div className="empty-state">No credit requests submitted yet.</div>
            ) : (
              <div>
                {myLoans.slice(0, 3).map((l) => {
                  const due = calculateLoanDeadline(l);
                  return (
                    <div key={l.id} className="notif-row">
                      <div>
                        <div style={{ fontWeight: 600 }}>{formatRwf(l.principalAmount)}</div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                          {l.purpose} • Due {due ? formatDate(due) : '—'}
                        </div>
                      </div>
                      <span className={getStatusBadgeClass(l.status)}>
                        {l.status.replace('_', ' ')}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: MY SHARES */}
      {(currentTab === 'contributions' || currentTab === 'my-shares') && (
        <div className="card card-flush">
          <div className="card-header">
            <div className="card-title">Contribution History</div>
            <button className="btn btn-primary btn-sm" onClick={() => setIsContribOpen(true)}>
              <Plus size={14} />
              <span>New Deposit</span>
            </button>
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Date</th>
                  <th>Category</th>
                  <th className="col-num">Shares</th>
                  <th className="col-num">Amount</th>
                  <th>Channel</th>
                  <th>Proof</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {myContributions.map((c) => (
                  <tr key={c.id}>
                    <td className="mono">{c.transactionReference}</td>
                    <td>{formatDate(c.contributionDate)}</td>
                    <td>{c.type === 'SOCIAL_FUND' ? 'Social Fund' : 'Shares'}</td>
                    <td className="col-num">
                      {c.type === 'SHARES' ? Math.floor((Number(c.amount) || 0) / sharePrice) : '—'}
                    </td>
                    <td className="col-num" style={{ fontWeight: 600 }}>{formatRwf(c.amount)}</td>
                    <td>{formatPaymentMethod(c.paymentMethod)}</td>
                    <td>
                      {c.proofDocumentName ? (
                        <span className="badge badge-neutral">
                          <Paperclip size={11} />
                          {c.proofDocumentName.slice(0, 14)}
                        </span>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    <td>
                      <span className={getStatusBadgeClass(c.status)}>
                        <span className="badge-dot" />
                        {c.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: CREDITS & LOANS */}
      {(currentTab === 'loans' || currentTab === 'credits') && (
        <div className="stack-md">
          {/* Cumulative Borrowing Capacity Analysis Card */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
              <div>
                <div className="card-title">Loan Eligibility &amp; Maximum Limit</div>
                <div className="card-subtitle">
                  A second loan is allowed if your pending + active loan commitments stay within your {eligibility.maxLoanMultiple}x share cap.
                </div>
              </div>
              <span className={`badge ${eligibility.canBorrow ? 'badge-success' : 'badge-danger'}`}>
                {eligibility.canBorrow ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
                {eligibility.canBorrow ? 'Eligible' : 'Limit Reached'}
              </span>
            </div>

            <div className="kpi-grid" style={{ marginBottom: '10px' }}>
              <div className="callout" style={{ flexDirection: 'column', gap: '2px' }}>
                <span className="form-hint">Max Loan Cap ({eligibility.maxLoanMultiple}x Shares)</span>
                <strong className="tabular" style={{ fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                  {formatRwf(eligibility.maxTotalLoanAllowed)}
                </strong>
              </div>
              <div className="callout" style={{ flexDirection: 'column', gap: '2px' }}>
                <span className="form-hint">Pending Loans Committed</span>
                <strong className="tabular" style={{ fontSize: '1.05rem', color: 'var(--warning-text)' }}>
                  {formatRwf(eligibility.existingPendingPrincipal)}
                </strong>
              </div>
              <div className="callout" style={{ flexDirection: 'column', gap: '2px' }}>
                <span className="form-hint">Active Balance Committed</span>
                <strong className="tabular" style={{ fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                  {formatRwf(eligibility.existingActivePrincipal)}
                </strong>
              </div>
              <div className={`callout ${eligibility.canBorrow ? 'callout-success' : 'callout-danger'}`} style={{ flexDirection: 'column', gap: '2px' }}>
                <span style={{ fontSize: '0.75rem' }}>Remaining Allowed to Borrow</span>
                <strong className="tabular" style={{ fontSize: '1.05rem' }}>
                  {formatRwf(eligibility.remainingAvailable)}
                </strong>
              </div>
            </div>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{
                  width: `${
                    eligibility.maxTotalLoanAllowed > 0
                      ? Math.min(100, Math.round((eligibility.totalCommitted / eligibility.maxTotalLoanAllowed) * 100))
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>

          <div className="card card-flush">
            <div className="card-header">
              <div className="card-title">My Credit History</div>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => setIsLoanOpen(true)}
                disabled={!eligibility.canBorrow}
              >
                Request Credit
              </button>
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Loan ID</th>
                    <th>Purpose</th>
                    <th>Deadline</th>
                    <th className="col-num">Amount Requested</th>
                    <th className="col-num">Profit</th>
                    <th className="col-num">Total Repayable</th>
                    <th className="col-num">Repaid</th>
                    <th>Status</th>
                    <th>Approved by</th>
                    <th className="col-num">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {myLoans.map((l) => {
                    const profit = calculateLoanProfit(l);
                    const totalRep = Number(l.totalRepayable) || Number(l.principalAmount) + profit;
                    const remaining = Math.max(0, totalRep - (Number(l.amountRepaid) || 0));
                    const due = calculateLoanDeadline(l);
                    const overdue = isLoanOverdue(l);
                    return (
                      <tr key={l.id}>
                        <td className="mono">LOAN-{l.id}</td>
                        <td style={{ maxWidth: '210px' }}>{l.purpose}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <div>{due ? formatDate(due) : '—'}</div>
                          {overdue && <span className="badge badge-danger">Overdue</span>}
                        </td>
                        <td className="col-num" style={{ fontWeight: 600 }}>
                          {formatRwf(l.principalAmount)}
                        </td>
                        <td className="col-num text-warning" style={{ fontWeight: 600 }}>
                          {formatRwf(profit)}
                        </td>
                        <td className="col-num">{formatRwf(totalRep)}</td>
                        <td className="col-num text-success" style={{ fontWeight: 600 }}>
                          {formatRwf(l.amountRepaid || 0)}
                        </td>
                        <td>
                          <span className={getStatusBadgeClass(l.status)}>
                            <span className="badge-dot" />
                            {l.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td>{l.reviewedBy || '—'}</td>
                        <td className="col-num">
                          {l.status === 'DISBURSED' && remaining > 0 ? (
                            <button
                              className="btn btn-primary btn-sm"
                              onClick={() => openPayInstallmentTab(l)}
                            >
                              Pay Installment
                            </button>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <ContributionModal
        isOpen={isContribOpen}
        onClose={() => setIsContribOpen(false)}
        onSuccess={onRefresh}
        defaultSharePrice={sharePrice}
        currentUser={currentUser}
        onLocalAdd={onLocalAddContribution}
        onNotify={onNotify}
      />

      <LoanApplicationModal
        isOpen={isLoanOpen}
        onClose={() => setIsLoanOpen(false)}
        onSuccess={onRefresh}
        sharesBalance={sharesBalance}
        allLoans={myLoans}
        policy={policy}
        currentUser={currentUser}
        onLocalAdd={onLocalAddLoan}
        onNotify={onNotify}
      />
    </div>
  );
}
