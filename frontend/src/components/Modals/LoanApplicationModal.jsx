import React, { useState, useEffect } from 'react';
import { X, AlertCircle, CheckCircle2 } from 'lucide-react';
import { memberAPI } from '../../services/api';
import { formatRwf, calculateMemberLoanEligibility } from '../../utils/cooperative';

export default function LoanApplicationModal({
  isOpen,
  onClose,
  onSuccess,
  sharesBalance = 0,
  allLoans = [],
  policy,
  currentUser,
  onLocalAdd,
  onNotify,
}) {
  const interestRate = Number(policy?.interestRatePercent) || 5.0;
  const maxMonths = Number(policy?.maxDurationMonths) || 12;

  const eligibility = calculateMemberLoanEligibility(
    { ...currentUser, sharesBalance },
    allLoans,
    policy
  );

  const [principalAmount, setPrincipalAmount] = useState('50000');
  const [durationMonths, setDurationMonths] = useState('6');
  const [purpose, setPurpose] = useState('Small business inventory expansion');
  const [guarantorName, setGuarantorName] = useState('Jean de Dieu Habimana');
  const [guarantorPhone, setGuarantorPhone] = useState('+250788400400');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const suggested = Math.min(50000, Math.max(0, Math.floor(eligibility.remainingAvailable)));
      setPrincipalAmount(String(suggested > 0 ? suggested : 0));
    }
  }, [isOpen, eligibility.remainingAvailable]);

  if (!isOpen) return null;

  const principal = parseFloat(principalAmount) || 0;
  const months = Math.max(1, parseInt(durationMonths, 10) || 1);
  const remainingLimit = eligibility.remainingAvailable;
  const isEligible = principal > 0 && principal <= remainingLimit;
  const profitAmount = principal * (interestRate / 100);
  const totalRepayable = principal + profitAmount;
  const monthlyInstallment = totalRepayable / months;
  const projectedDue = new Date();
  projectedDue.setMonth(projectedDue.getMonth() + months);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isEligible) {
      if (onNotify) {
        onNotify(
          `Cannot exceed remaining loan limit (${formatRwf(remainingLimit)}). Already committed: ${formatRwf(eligibility.totalCommitted)}.`,
          'error'
        );
      }
      return;
    }

    setLoading(true);
    const payload = {
      principalAmount: principal,
      durationMonths: months,
      purpose: purpose.trim(),
      guarantorName: guarantorName.trim(),
      guarantorPhone: guarantorPhone.trim(),
    };

    try {
      await memberAPI.applyForLoan(payload);
      if (onNotify) onNotify('Loan application submitted for review.', 'success');
      if (onSuccess) onSuccess();
    } catch (err) {
      const errMsg = err.response?.data?.message;
      if (errMsg && err.response?.status >= 400 && err.response?.status < 500) {
        if (onNotify) onNotify(errMsg, 'error');
        setLoading(false);
        return;
      }
      if (onLocalAdd) {
        onLocalAdd({
          id: Date.now(),
          user: currentUser,
          ...payload,
          interestRate,
          totalRepayable,
          monthlyInstallment,
          amountRepaid: 0,
          status: 'APPLIED',
          appliedDate: new Date().toISOString(),
          dueDate: projectedDue.toISOString(),
        });
      }
      if (onNotify) onNotify('Loan application submitted for review.', 'success');
    } finally {
      setLoading(false);
      onClose();
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-title">Request Cooperative Credit</span>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body stack-sm">
            {/* Cumulative Loan Eligibility Breakdown */}
            <div className={`callout ${eligibility.canBorrow ? 'callout-info' : 'callout-danger'}`}>
              {eligibility.canBorrow ? (
                <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
              ) : (
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
              )}
              <div style={{ width: '100%', fontSize: '0.8rem' }}>
                <div style={{ fontWeight: 600, marginBottom: '4px' }}>
                  {eligibility.canBorrow
                    ? `Eligible to borrow up to ${formatRwf(remainingLimit)}`
                    : 'Maximum borrowing limit reached'}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' }}>
                  <span>Total limit ({eligibility.maxLoanMultiple}x shares): <strong>{formatRwf(eligibility.maxTotalLoanAllowed)}</strong></span>
                  <span>Pending: <strong>{formatRwf(eligibility.existingPendingPrincipal)}</strong></span>
                  <span>Active balance: <strong>{formatRwf(eligibility.existingActivePrincipal)}</strong></span>
                </div>
              </div>
            </div>

            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label className="form-label">Amount Requested (RWF)</label>
                <span className="form-hint">
                  Remaining allowed: <strong>{formatRwf(remainingLimit)}</strong>
                </span>
              </div>
              <input
                type="number"
                className="form-input tabular"
                value={principalAmount}
                onChange={(e) => setPrincipalAmount(e.target.value)}
                min="1000"
                step="1000"
                required
              />
              {!isEligible && principal > 0 && (
                <div className="form-error" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <AlertCircle size={13} />
                  <span>
                    Exceeds your remaining available limit ({formatRwf(remainingLimit)}) including active and pending loans.
                  </span>
                </div>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">Repayment Tenure: {months} month(s) • Deadline {projectedDue.toLocaleDateString('en-GB')}</label>
              <input
                type="range"
                min="1"
                max={maxMonths}
                value={months}
                onChange={(e) => setDurationMonths(e.target.value)}
                style={{ width: '100%', accentColor: 'var(--brand)' }}
              />
            </div>

            <div className="loan-calc-box">
              <div>
                <div className="form-hint">Monthly Installment</div>
                <div className="tabular" style={{ fontSize: '1.02rem', fontWeight: 600 }}>
                  {formatRwf(monthlyInstallment)}
                </div>
              </div>
              <div>
                <div className="form-hint">Loan Profit ({interestRate}% interest)</div>
                <div className="tabular text-warning" style={{ fontSize: '1.02rem', fontWeight: 600 }}>
                  {formatRwf(profitAmount)}
                </div>
              </div>
              <div style={{ gridColumn: 'span 2', borderTop: '1px solid var(--border)', paddingTop: '8px', display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem' }}>
                <span className="text-muted">Total Repayable</span>
                <strong className="tabular">{formatRwf(totalRepayable)}</strong>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Purpose</label>
              <input
                type="text"
                className="form-input"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                required
              />
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Guarantor Name</label>
                <input
                  type="text"
                  className="form-input"
                  value={guarantorName}
                  onChange={(e) => setGuarantorName(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Guarantor Phone</label>
                <input
                  type="tel"
                  className="form-input"
                  value={guarantorPhone}
                  onChange={(e) => setGuarantorPhone(e.target.value)}
                  required
                />
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading || !isEligible}>
              {loading ? 'Submitting...' : 'Submit Application'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
