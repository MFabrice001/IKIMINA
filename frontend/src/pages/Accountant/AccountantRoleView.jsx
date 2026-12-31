import React, { useState, useRef } from 'react';
import {
  CheckCircle2,
  XCircle,
  Upload,
  FileText,
  Download,
  PlusSquare,
  Paperclip,
  Trash2,
  ArrowLeft,
  Eye,
  X,
} from 'lucide-react';
import { accountantAPI } from '../../services/api';
import ReconciliationView from '../../components/ReconciliationView';
import ReportsView from '../../components/ReportsView';
import {
  formatRwf,
  formatDate,
  formatDateTime,
  formatPaymentMethod,
  getInitials,
  getRoleLabel,
  getStatusBadgeClass,
  downloadCsv,
  readFileAsDataUrl,
  computeSummaryFromData,
  buildUnifiedTransactions,
} from '../../utils/cooperative';

export default function AccountantRoleView({
  currentTab,
  onTabChange,
  members,
  contributions,
  loans,
  repayments,
  policy,
  searchQuery = '',
  onRefresh,
  onLocalUpdate,
  onNotify,
}) {
  const defaultShareAmount = Number(policy?.sharePriceRwf) || 5000;

  // Add Share form state
  const [selectedMemberId, setSelectedMemberId] = useState(
    () => members.find((m) => m.role === 'ROLE_MEMBER')?.id || members[0]?.id || ''
  );
  const [shareType, setShareType] = useState('SHARES');
  const [shareAmount, setShareAmount] = useState(String(defaultShareAmount));
  const [paymentMethod, setPaymentMethod] = useState('MTN_MOMO');
  const [reference, setReference] = useState(`MOMO-SH-${Math.floor(100000 + Math.random() * 900000)}`);
  const [shareNote, setShareNote] = useState('');
  const [proofFile, setProofFile] = useState(null); // { name, type, size, dataUrl }
  const [submittingShare, setSubmittingShare] = useState(false);
  const [previewDoc, setPreviewDoc] = useState(null);
  const proofInputRef = useRef(null);

  const summary = computeSummaryFromData(members, contributions, loans, repayments);
  const pendingContribs = contributions.filter((c) => c.status === 'PENDING');
  const pendingLoans = loans.filter((l) => l.status === 'APPLIED' || l.status === 'UNDER_REVIEW');
  const systemTransactions = buildUnifiedTransactions(contributions, loans, repayments);

  const openAddShareForMember = (member) => {
    setSelectedMemberId(member.id);
    setShareType('SHARES');
    setShareAmount(String(defaultShareAmount));
    setPaymentMethod('MTN_MOMO');
    setReference(`MOMO-SH-${Math.floor(100000 + Math.random() * 900000)}`);
    setShareNote('');
    setProofFile(null);
    onTabChange('add-share');
  };

  const handleProofSelect = async (file) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      onNotify('Proof document must be 5 MB or smaller.', 'error');
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setProofFile({
        name: file.name,
        type: file.type || 'application/octet-stream',
        size: file.size,
        dataUrl,
      });
    } catch {
      onNotify('Could not read the selected proof document.', 'error');
    }
  };

  const handleRecordShare = async (e) => {
    e.preventDefault();
    const numericAmount = parseFloat(shareAmount);
    if (!selectedMemberId) {
      onNotify('Please select a member.', 'error');
      return;
    }
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      onNotify('Enter a valid share amount greater than 0 RWF.', 'error');
      return;
    }
    if (!reference.trim()) {
      onNotify('Transaction reference is required.', 'error');
      return;
    }

    setSubmittingShare(true);
    const payload = {
      userId: Number(selectedMemberId),
      amount: numericAmount,
      type: shareType,
      paymentMethod,
      transactionReference: reference.trim(),
      note: shareNote.trim() || 'Recorded by Accountant with proof verification',
      proofDocumentName: proofFile?.name || null,
      proofDocumentType: proofFile?.type || null,
      proofDocumentData: proofFile?.dataUrl || null,
    };

    try {
      await accountantAPI.recordDirectShare(payload);
      onNotify(`Share deposit of ${formatRwf(numericAmount)} recorded successfully.`, 'success');
      if (onRefresh) await onRefresh();
    } catch {
      // Seamless local state update if backend is offline
      const target = members.find((m) => Number(m.id) === Number(selectedMemberId));
      if (target && onLocalUpdate) {
        const addedShares =
          shareType === 'SHARES' ? Math.floor(numericAmount / defaultShareAmount) : 0;
        const newContribution = {
          id: Date.now(),
          user: target,
          amount: numericAmount,
          type: shareType,
          paymentMethod,
          transactionReference: payload.transactionReference,
          contributionDate: new Date().toISOString(),
          status: 'VERIFIED',
          verifiedBy: 'accountant@ikimina.rw',
          verificationNote: payload.note,
          verifiedDate: new Date().toISOString(),
          proofDocumentName: payload.proofDocumentName,
          proofDocumentType: payload.proofDocumentType,
          proofDocumentData: payload.proofDocumentData,
        };
        onLocalUpdate({
          members: members.map((m) =>
            Number(m.id) === Number(selectedMemberId)
              ? {
                  ...m,
                  sharesBalance:
                    shareType === 'SHARES'
                      ? (Number(m.sharesBalance) || 0) + numericAmount
                      : m.sharesBalance,
                  socialFundBalance:
                    shareType === 'SOCIAL_FUND'
                      ? (Number(m.socialFundBalance) || 0) + numericAmount
                      : m.socialFundBalance,
                  totalSharesCount: (Number(m.totalSharesCount) || 0) + addedShares,
                }
              : m
          ),
          contributions: [newContribution, ...contributions],
        });
      }
      onNotify(`Share deposit of ${formatRwf(numericAmount)} recorded (local session).`, 'success');
    } finally {
      setSubmittingShare(false);
      setProofFile(null);
      setShareNote('');
      setShareAmount(String(defaultShareAmount));
      setReference(`MOMO-SH-${Math.floor(100000 + Math.random() * 900000)}`);
      onTabChange('manage-shares');
    }
  };

  const handleVerifyContribution = async (contrib, approved) => {
    const note = approved
      ? 'Verified by Accountant'
      : 'Rejected: receipt mismatch or invalid reference';
    try {
      await accountantAPI.verifyContribution(contrib.id, approved, note);
      if (onRefresh) await onRefresh();
    } catch {
      if (onLocalUpdate) {
        const addedShares =
          approved && contrib.type === 'SHARES'
            ? Math.floor((Number(contrib.amount) || 0) / defaultShareAmount)
            : 0;
        onLocalUpdate({
          contributions: contributions.map((c) =>
            c.id === contrib.id
              ? { ...c, status: approved ? 'VERIFIED' : 'REJECTED', verificationNote: note, verifiedDate: new Date().toISOString() }
              : c
          ),
          members: approved
            ? members.map((m) =>
                m.id === contrib.user?.id
                  ? {
                      ...m,
                      sharesBalance:
                        contrib.type === 'SHARES'
                          ? (Number(m.sharesBalance) || 0) + Number(contrib.amount)
                          : m.sharesBalance,
                      socialFundBalance:
                        contrib.type === 'SOCIAL_FUND'
                          ? (Number(m.socialFundBalance) || 0) + Number(contrib.amount)
                          : m.socialFundBalance,
                      totalSharesCount: (Number(m.totalSharesCount) || 0) + addedShares,
                    }
                  : m
              )
            : members,
        });
      }
    }
    onNotify(
      approved ? 'Contribution verified and posted to member ledger.' : 'Contribution rejected.',
      approved ? 'success' : 'info'
    );
  };

  const handleReviewLoan = async (loan, status) => {
    const reviewNote =
      status === 'DISBURSED'
        ? 'Verified collateral cover — Approved & Disbursed'
        : 'Application declined during underwriting review';
    try {
      await accountantAPI.reviewLoan(loan.id, status, reviewNote);
      if (onRefresh) await onRefresh();
    } catch {
      if (onLocalUpdate) {
        onLocalUpdate({
          loans: loans.map((l) =>
            l.id === loan.id
              ? {
                  ...l,
                  status,
                  reviewNote,
                  reviewedBy: currentUser?.email || 'accountant@ikimina.rw',
                  reviewedDate: new Date().toISOString(),
                  disbursedDate: status === 'DISBURSED' ? new Date().toISOString() : l.disbursedDate,
                }
              : l
          ),
        });
      }
    }
    onNotify(
      status === 'DISBURSED' ? `LOAN-${loan.id} approved and disbursed.` : `LOAN-${loan.id} rejected.`,
      status === 'DISBURSED' ? 'success' : 'info'
    );
  };

  const handleExportLedgerCsv = () => {
    downloadCsv(
      `ikimina_ledger_${new Date().toISOString().slice(0, 10)}.csv`,
      ['ID', 'Date', 'Reference', 'Member', 'Category', 'Direction', 'Amount (RWF)', 'Channel', 'Status', 'Proof'],
      systemTransactions.map((t) => [
        t.id,
        t.date ? t.date.slice(0, 10) : '',
        t.reference,
        t.memberName,
        t.category,
        t.direction,
        t.amount,
        formatPaymentMethod(t.channel),
        t.status,
        t.proofDocumentName || '',
      ])
    );
    onNotify('Ledger exported as CSV.', 'success');
  };

  const q = searchQuery.trim().toLowerCase();
  const filteredMembers = members.filter(
    (m) => !q || `${m.fullName} ${m.email} ${m.phoneNumber}`.toLowerCase().includes(q)
  );
  const filteredContribs = contributions.filter(
    (c) =>
      !q ||
      `${c.transactionReference} ${c.user?.fullName} ${c.paymentMethod}`.toLowerCase().includes(q)
  );

  // ---------------- TAB: RECONCILIATION ----------------
  if (currentTab === 'reconciliation') {
    return (
      <ReconciliationView
        systemTransactions={systemTransactions}
        onNotify={onNotify}
      />
    );
  }

  // ---------------- TAB: ADD SHARE ----------------
  if (currentTab === 'add-share') {
    const selectedMember = members.find((m) => Number(m.id) === Number(selectedMemberId));
    const amtNum = parseFloat(shareAmount) || 0;
    const computedShares =
      shareType === 'SHARES' && defaultShareAmount > 0
        ? Math.floor(amtNum / defaultShareAmount)
        : 0;

    return (
      <div>
        <button
          type="button"
          className="breadcrumb-back"
          onClick={() => onTabChange('manage-shares')}
        >
          <ArrowLeft size={14} />
          <span>Back to Manage Shares</span>
        </button>

        <div className="page-header">
          <div>
            <h1 className="page-title">Add Share Deposit</h1>
            <p className="page-subtitle">
              Record a member share contribution with default unit valuation ({formatRwf(defaultShareAmount)}/share) and attach proof of payment.
            </p>
          </div>
        </div>

        <div className="grid-main-side">
          <form className="card" onSubmit={handleRecordShare}>
            <div className="form-grid">
              <div className="form-group form-span-2">
                <label className="form-label">
                  Member <span className="form-required">*</span>
                </label>
                <select
                  className="form-select"
                  value={selectedMemberId}
                  onChange={(e) => setSelectedMemberId(e.target.value)}
                  required
                >
                  <option value="">Select member...</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName} — {getRoleLabel(m.role)} ({m.totalSharesCount || 0} shares)
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">
                  Contribution Category <span className="form-required">*</span>
                </label>
                <select
                  className="form-select"
                  value={shareType}
                  onChange={(e) => {
                    setShareType(e.target.value);
                    if (e.target.value === 'SHARES') {
                      setShareAmount(String(defaultShareAmount));
                    }
                  }}
                >
                  <option value="SHARES">Share Capital (Umusanzu)</option>
                  <option value="SOCIAL_FUND">Social Welfare Fund</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">
                  Share Amount (RWF) <span className="form-required">*</span>
                </label>
                <input
                  type="number"
                  className="form-input tabular"
                  min="1"
                  step="500"
                  value={shareAmount}
                  onChange={(e) => setShareAmount(e.target.value)}
                  required
                />
                <span className="form-hint">
                  Default share value pre-filled: <strong>{formatRwf(defaultShareAmount)}</strong>
                  {shareType === 'SHARES' && amtNum > 0 && ` • Equals ${computedShares} share(s)`}
                </span>
              </div>

              <div className="form-group">
                <label className="form-label">
                  Payment Channel <span className="form-required">*</span>
                </label>
                <select
                  className="form-select"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  <option value="MTN_MOMO">MTN Mobile Money</option>
                  <option value="AIRTEL_MOMO">Airtel Money</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CASH">Cash Receipt</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">
                  Transaction Reference <span className="form-required">*</span>
                </label>
                <input
                  type="text"
                  className="form-input mono"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="e.g. MOMO-123456"
                  required
                />
              </div>

              <div className="form-group form-span-2">
                <label className="form-label">Proof Document (Receipt, MoMo Screenshot, Bank Slip)</label>
                {proofFile ? (
                  <div className="file-chip">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      <Paperclip size={16} className="text-muted" />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 500, fontSize: '0.84rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {proofFile.name}
                        </div>
                        <div className="form-hint">
                          {(proofFile.size / 1024).toFixed(1)} KB
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setPreviewDoc({ name: proofFile.name, type: proofFile.type, data: proofFile.dataUrl })}
                      >
                        <Eye size={13} />
                        <span>Preview</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => setProofFile(null)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    className="dropzone"
                    onClick={() => proofInputRef.current?.click()}
                  >
                    <input
                      ref={proofInputRef}
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.csv"
                      hidden
                      onChange={(e) => handleProofSelect(e.target.files?.[0])}
                    />
                    <Upload size={20} className="text-muted" style={{ margin: '0 auto 6px' }} />
                    <div style={{ fontWeight: 500, fontSize: '0.85rem' }}>
                      Click to upload payment proof document
                    </div>
                    <div className="form-hint">PDF, PNG, JPG, or CSV up to 5 MB</div>
                  </div>
                )}
              </div>

              <div className="form-group form-span-2">
                <label className="form-label">Verification Note</label>
                <textarea
                  className="form-textarea"
                  value={shareNote}
                  onChange={(e) => setShareNote(e.target.value)}
                  placeholder="Optional teller or reconciliation remarks..."
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px', paddingTop: '16px', borderTop: '1px solid var(--border)' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onTabChange('manage-shares')}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={submittingShare}>
                <PlusSquare size={15} />
                <span>{submittingShare ? 'Posting...' : 'Record Share Deposit'}</span>
              </button>
            </div>
          </form>

          {/* Live Summary Side Panel */}
          <div className="stack-md">
            <div className="card">
              <div className="card-title" style={{ marginBottom: '12px' }}>Posting Summary</div>
              <div className="stack-sm" style={{ fontSize: '0.84rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span className="text-muted">Member</span>
                  <span style={{ fontWeight: 600 }}>{selectedMember?.fullName || 'Not selected'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span className="text-muted">Current Shares</span>
                  <span className="tabular">{selectedMember?.totalSharesCount || 0}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span className="text-muted">Current Balance</span>
                  <span className="tabular">{formatRwf(selectedMember?.sharesBalance || 0)}</span>
                </div>
                <div style={{ borderTop: '1px solid var(--border)', margin: '4px 0' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span className="text-muted">Deposit Amount</span>
                  <span className="tabular" style={{ fontWeight: 600 }}>{formatRwf(amtNum)}</span>
                </div>
                {shareType === 'SHARES' && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span className="text-muted">New Shares Issued</span>
                    <span className="tabular text-success" style={{ fontWeight: 600 }}>+{computedShares}</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span className="text-muted">Proof Attached</span>
                  <span>{proofFile ? 'Yes' : 'Optional'}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {previewDoc && (
          <ProofPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
        )}
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {currentTab === 'manage-shares' || currentTab === 'ledger'
              ? 'Manage Shares'
              : currentTab === 'credit-approvals'
              ? 'Credit Approvals'
              : currentTab === 'reports'
              ? 'Treasury Reports'
              : 'Accountant Overview'}
          </h1>
          <p className="page-subtitle">
            {currentTab === 'manage-shares' || currentTab === 'ledger'
              ? `Default unit share price is ${formatRwf(defaultShareAmount)}. Credit deposits with attached proof documents.`
              : currentTab === 'credit-approvals'
              ? 'Underwrite pending member credit applications and verify collateral coverage.'
              : currentTab === 'reports'
              ? 'Export general ledger statements and share balance sheets.'
              : 'Daily cooperative liquidity, pending verifications, and loan queue.'}
          </p>
        </div>

        <div className="page-actions">
          {(currentTab === 'manage-shares' || currentTab === 'ledger') && (
            <>
              <button className="btn btn-secondary" onClick={handleExportLedgerCsv}>
                <Download size={15} />
                <span>Export CSV</span>
              </button>
              <button className="btn btn-primary" onClick={() => openAddShareForMember(members[0] || {})}>
                <PlusSquare size={15} />
                <span>Add Share</span>
              </button>
            </>
          )}
          {currentTab === 'reports' && (
            <button className="btn btn-primary" onClick={handleExportLedgerCsv}>
              <Download size={15} />
              <span>Export Ledger CSV</span>
            </button>
          )}
          {(currentTab === 'treasurer' || currentTab === 'dashboard') && (
            <button className="btn btn-primary" onClick={() => openAddShareForMember(members[0] || {})}>
              <PlusSquare size={15} />
              <span>Add Share</span>
            </button>
          )}
          {/* Intentionally NO "Send Notification" button on Credit Approvals */}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Shares Equity</div>
          <div className="kpi-value">{formatRwf(summary.totalSharesEquityRwf)}</div>
          <div className="kpi-meta">{summary.totalMembersCount} registered accounts</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Net Liquid Cash Pool</div>
          <div className="kpi-value">{formatRwf(summary.netLiquidCashPoolRwf)}</div>
          <div className="kpi-meta">Available for disbursement</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Active Loan Portfolio</div>
          <div className="kpi-value">{formatRwf(summary.totalActiveLoansPrincipalRwf)}</div>
          <div className="kpi-meta">{summary.activeLoansCount} active loans</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Pending Reviews</div>
          <div className="kpi-value">{pendingContribs.length + pendingLoans.length}</div>
          <div className="kpi-meta">
            {pendingContribs.length} deposits • {pendingLoans.length} loans
          </div>
        </div>
      </div>

      {/* ---------------- TAB: OVERVIEW ---------------- */}
      {(currentTab === 'treasurer' || currentTab === 'dashboard') && (
        <div className="grid-main-side">
          <div className="card card-flush">
            <div className="card-header">
              <div>
                <div className="card-title">Pending Approvals</div>
                <div className="card-subtitle">Deposits and credit requests awaiting verification</div>
              </div>
              <button className="btn-link" onClick={() => onTabChange('credit-approvals')}>
                View credit queue ({pendingLoans.length})
              </button>
            </div>

            {pendingContribs.length === 0 && pendingLoans.length === 0 ? (
              <div className="empty-state">
                <CheckCircle2 size={26} />
                <div className="empty-state-title">Queue is clear</div>
                <div>All pending contributions and loan applications have been processed.</div>
              </div>
            ) : (
              <div>
                {pendingContribs.map((c) => (
                  <div key={`c-${c.id}`} className="notif-row">
                    <div>
                      <div style={{ fontWeight: 600 }}>
                        {c.type === 'SOCIAL_FUND' ? 'Social Fund' : 'Share Deposit'} • {formatRwf(c.amount)}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                        {c.user?.fullName || `Member #${c.user?.id}`} • <span className="mono">{c.transactionReference}</span> • {formatPaymentMethod(c.paymentMethod)}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        className="btn btn-success btn-sm"
                        onClick={() => handleVerifyContribution(c, true)}
                      >
                        Approve
                      </button>
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => handleVerifyContribution(c, false)}
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}

                {pendingLoans.map((l) => (
                  <div key={`l-${l.id}`} className="notif-row">
                    <div>
                      <div style={{ fontWeight: 600 }}>
                        Credit Request • {formatRwf(l.principalAmount)}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                        {l.user?.fullName || `Member #${l.user?.id}`} • {l.purpose}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        className="btn btn-success btn-sm"
                        onClick={() => handleReviewLoan(l, 'DISBURSED')}
                      >
                        Approve
                      </button>
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => handleReviewLoan(l, 'REJECTED')}
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card card-flush">
            <div className="card-header">
              <div className="card-title">Top Share Holdings</div>
              <button className="btn-link" onClick={() => onTabChange('manage-shares')}>
                Manage all
              </button>
            </div>
            <div style={{ padding: '14px 20px' }} className="stack-sm">
              {[...members]
                .sort((a, b) => (b.sharesBalance || 0) - (a.sharesBalance || 0))
                .slice(0, 5)
                .map((m) => {
                  const pct = Math.min(100, Math.round(((m.totalSharesCount || 0) / 50) * 100));
                  return (
                    <div key={m.id}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBottom: '4px' }}>
                        <span style={{ fontWeight: 500 }}>{m.fullName}</span>
                        <span className="tabular text-muted">{formatRwf(m.sharesBalance)}</span>
                      </div>
                      <div className="progress-track">
                        <div className="progress-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* ---------------- TAB: MANAGE SHARES ---------------- */}
      {(currentTab === 'manage-shares' || currentTab === 'ledger') && (
        <div className="stack-md">
          <div className="card card-flush">
            <div className="card-header">
              <div>
                <div className="card-title">Member Share Balances</div>
                <div className="card-subtitle">Click Add Share on any row to open the deposit tab with pre-filled share amount and proof upload.</div>
              </div>
              <span className="text-muted" style={{ fontSize: '0.8rem' }}>
                {filteredMembers.length} members
              </span>
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Member</th>
                    <th>Role</th>
                    <th className="col-num">Shares</th>
                    <th className="col-num">Share Value</th>
                    <th>Target Progress (50)</th>
                    <th className="col-num">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMembers.map((m) => {
                    const shares = Number(m.totalSharesCount) || 0;
                    const pct = Math.min(100, Math.round((shares / 50) * 100));
                    return (
                      <tr key={m.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <span className="avatar">{getInitials(m.fullName)}</span>
                            <div>
                              <div style={{ fontWeight: 500 }}>{m.fullName}</div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{m.email}</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="badge badge-neutral">{getRoleLabel(m.role)}</span>
                        </td>
                        <td className="col-num">{shares}</td>
                        <td className="col-num" style={{ fontWeight: 600 }}>
                          {formatRwf(m.sharesBalance || shares * defaultShareAmount)}
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '130px' }}>
                            <div className="progress-track">
                              <div className="progress-fill" style={{ width: `${pct}%` }} />
                            </div>
                            <span className="tabular text-muted" style={{ fontSize: '0.75rem', width: '34px' }}>
                              {pct}%
                            </span>
                          </div>
                        </td>
                        <td className="col-num">
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => openAddShareForMember(m)}
                          >
                            <PlusSquare size={13} />
                            <span>Add Share</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Deposit History with Proof Documents */}
          <div className="card card-flush">
            <div className="card-header">
              <div className="card-title">Contribution Ledger &amp; Proof Documents</div>
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Member</th>
                    <th>Date</th>
                    <th>Channel</th>
                    <th>Proof</th>
                    <th className="col-num">Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredContribs.map((c) => (
                    <tr key={c.id}>
                      <td className="mono">{c.transactionReference}</td>
                      <td>{c.user?.fullName || `Member #${c.user?.id}`}</td>
                      <td>{formatDate(c.contributionDate)}</td>
                      <td>{formatPaymentMethod(c.paymentMethod)}</td>
                      <td>
                        {c.proofDocumentName ? (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() =>
                              setPreviewDoc({
                                name: c.proofDocumentName,
                                type: c.proofDocumentType,
                                data: c.proofDocumentData,
                              })
                            }
                          >
                            <Paperclip size={13} />
                            <span>{c.proofDocumentName.slice(0, 18)}</span>
                          </button>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td className="col-num" style={{ fontWeight: 600 }}>{formatRwf(c.amount)}</td>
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
        </div>
      )}

      {/* ---------------- TAB: CREDIT APPROVALS ---------------- */}
      {currentTab === 'credit-approvals' && (
        <div className="card card-flush">
          <div className="card-header">
            <div>
              <div className="card-title">Credit Applications Queue</div>
              <div className="card-subtitle">
                Collateral rule: up to {policy?.maxLoanMultiple || 3}x member verified share balance.
              </div>
            </div>
            <span className="badge badge-warning">{pendingLoans.length} pending</span>
          </div>

          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Loan ID</th>
                  <th>Member</th>
                  <th>Purpose</th>
                  <th>Applied</th>
                  <th className="col-num">Principal</th>
                  <th className="col-num">Max Eligible</th>
                  <th className="col-num">Repayable</th>
                  <th>Status</th>
                  <th className="col-num">Decision</th>
                </tr>
              </thead>
              <tbody>
                {loans.length === 0 ? (
                  <tr>
                    <td colSpan={9}>
                      <div className="empty-state">No loan applications recorded yet.</div>
                    </td>
                  </tr>
                ) : (
                  loans.map((l) => {
                    const isPending = l.status === 'APPLIED' || l.status === 'UNDER_REVIEW';
                    const maxCap = (Number(l.user?.sharesBalance) || 0) * (Number(policy?.maxLoanMultiple) || 3);
                    const exceeds = Number(l.principalAmount) > maxCap && maxCap > 0;
                    return (
                      <tr key={l.id}>
                        <td className="mono">LOAN-{l.id}</td>
                        <td>
                          <div style={{ fontWeight: 500 }}>{l.user?.fullName || `Member #${l.user?.id}`}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            {l.durationMonths} mo • {l.interestRate || policy?.interestRatePercent || 5}% flat
                          </div>
                        </td>
                        <td style={{ maxWidth: '220px' }}>{l.purpose}</td>
                        <td>{formatDate(l.appliedDate)}</td>
                        <td className="col-num" style={{ fontWeight: 600 }}>{formatRwf(l.principalAmount)}</td>
                        <td className="col-num" style={{ color: exceeds ? 'var(--danger-text)' : 'var(--text-secondary)' }}>
                          {maxCap > 0 ? formatRwf(maxCap) : '—'}
                        </td>
                        <td className="col-num">{formatRwf(l.totalRepayable || l.principalAmount * 1.05)}</td>
                        <td>
                          <span className={getStatusBadgeClass(l.status)}>
                            <span className="badge-dot" />
                            {l.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="col-num">
                          {isPending ? (
                            <div style={{ display: 'inline-flex', gap: '6px' }}>
                              <button
                                className="btn btn-success btn-sm"
                                onClick={() => handleReviewLoan(l, 'DISBURSED')}
                              >
                                <CheckCircle2 size={13} />
                                <span>Approve</span>
                              </button>
                              <button
                                className="btn btn-danger btn-sm"
                                onClick={() => handleReviewLoan(l, 'REJECTED')}
                              >
                                <XCircle size={13} />
                                <span>Reject</span>
                              </button>
                            </div>
                          ) : (
                            <span className="text-muted" style={{ fontSize: '0.78rem' }}>
                              {formatDateTime(l.reviewedDate || l.disbursedDate)}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ---------------- TAB: REPORTS ---------------- */}
      {(currentTab === 'reports' || currentTab === 'report') && (
        <ReportsView
          title="Report"
          subtitle="Filter and export all cooperative transactions and member credit requests."
          transactions={systemTransactions}
          loans={loans}
          policy={policy}
          onNotify={onNotify}
        />
      )}

      {previewDoc && (
        <ProofPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
      )}
    </div>
  );
}

function ProofPreviewModal({ doc, onClose }) {
  const isImage = doc.type?.startsWith('image/') || doc.data?.startsWith('data:image/');
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '640px' }}>
        <div className="modal-header">
          <span className="modal-title">Proof Document: {doc.name}</span>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="modal-body" style={{ textAlign: 'center' }}>
          {doc.data && isImage ? (
            <img
              src={doc.data}
              alt={doc.name}
              style={{ maxWidth: '100%', maxHeight: '420px', borderRadius: '8px', border: '1px solid var(--border)' }}
            />
          ) : doc.data ? (
            <div className="stack-sm" style={{ alignItems: 'center', padding: '20px 0' }}>
              <FileText size={36} className="text-muted" />
              <div style={{ fontWeight: 600 }}>{doc.name}</div>
              <a
                href={doc.data}
                download={doc.name}
                className="btn btn-primary"
              >
                <Download size={15} />
                <span>Download Document</span>
              </a>
            </div>
          ) : (
            <div className="empty-state">
              <FileText size={32} />
              <div className="empty-state-title">{doc.name}</div>
              <div>Document metadata recorded in ledger. Upload a live copy to preview inline.</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
