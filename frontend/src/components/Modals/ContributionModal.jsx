import React, { useState, useRef, useEffect } from 'react';
import { X, Upload, Paperclip, Trash2 } from 'lucide-react';
import { memberAPI } from '../../services/api';
import { formatRwf, readFileAsDataUrl } from '../../utils/cooperative';

export default function ContributionModal({
  isOpen,
  onClose,
  onSuccess,
  defaultSharePrice = 5000,
  currentUser,
  onLocalAdd,
  onNotify,
}) {
  const [type, setType] = useState('SHARES');
  const [amount, setAmount] = useState(String(defaultSharePrice));
  const [paymentMethod, setPaymentMethod] = useState('MTN_MOMO');
  const [transactionReference, setTransactionReference] = useState(
    () => 'MOMO-' + Math.floor(100000 + Math.random() * 900000)
  );
  const [proofFile, setProofFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setAmount(String(defaultSharePrice));
      setTransactionReference('MOMO-' + Math.floor(100000 + Math.random() * 900000));
      setProofFile(null);
    }
  }, [isOpen, defaultSharePrice]);

  if (!isOpen) return null;

  const handleFile = async (file) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      if (onNotify) onNotify('Proof document must be 5 MB or smaller.', 'error');
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setProofFile({ name: file.name, type: file.type, size: file.size, dataUrl });
    } catch {
      if (onNotify) onNotify('Unable to read selected file.', 'error');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numericAmount = parseFloat(amount);
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      if (onNotify) onNotify('Please enter a valid positive amount.', 'error');
      return;
    }

    setLoading(true);
    const payload = {
      amount: numericAmount,
      type,
      paymentMethod,
      transactionReference: transactionReference.trim(),
      proofDocumentName: proofFile?.name || null,
      proofDocumentType: proofFile?.type || null,
      proofDocumentData: proofFile?.dataUrl || null,
    };

    try {
      await memberAPI.submitContribution(payload);
      if (onNotify) onNotify(`Deposit of ${formatRwf(numericAmount)} submitted for verification.`, 'success');
      if (onSuccess) onSuccess();
    } catch {
      if (onLocalAdd) {
        onLocalAdd({
          id: Date.now(),
          user: currentUser,
          ...payload,
          contributionDate: new Date().toISOString(),
          status: 'PENDING',
        });
      }
      if (onNotify) onNotify(`Deposit of ${formatRwf(numericAmount)} submitted (pending review).`, 'success');
    } finally {
      setLoading(false);
      onClose();
    }
  };

  const parsed = parseFloat(amount) || 0;
  const sharesCount = Math.floor(parsed / (defaultSharePrice || 5000));

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-title">Submit Contribution</span>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body stack-sm">
            <div className="form-group">
              <label className="form-label">Category</label>
              <select
                className="form-select"
                value={type}
                onChange={(e) => setType(e.target.value)}
              >
                <option value="SHARES">Share Capital (Umusanzu)</option>
                <option value="SOCIAL_FUND">Social Welfare Fund</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Amount (RWF)</label>
              <input
                type="number"
                className="form-input tabular"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                min="500"
                step="500"
                required
              />
              <span className="form-hint">
                {type === 'SHARES'
                  ? `Default share value: ${formatRwf(defaultSharePrice)} • Equals ${sharesCount} share(s)`
                  : 'Allocated directly to cooperative social welfare fund.'}
              </span>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Payment Channel</label>
                <select
                  className="form-select"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  <option value="MTN_MOMO">MTN MoMo</option>
                  <option value="AIRTEL_MOMO">Airtel Money</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CASH">Cash Receipt</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Reference Code</label>
                <input
                  type="text"
                  className="form-input mono"
                  value={transactionReference}
                  onChange={(e) => setTransactionReference(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Proof Document (Optional)</label>
              {proofFile ? (
                <div className="file-chip">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    <Paperclip size={14} className="text-muted" />
                    <span style={{ fontSize: '0.82rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {proofFile.name}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => setProofFile(null)}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ) : (
                <div className="dropzone" style={{ padding: '14px' }} onClick={() => fileRef.current?.click()}>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                    hidden
                    onChange={(e) => handleFile(e.target.files?.[0])}
                  />
                  <Upload size={16} className="text-muted" style={{ margin: '0 auto 4px' }} />
                  <div style={{ fontSize: '0.8rem', fontWeight: 500 }}>Attach receipt or MoMo screenshot</div>
                </div>
              )}
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Submitting...' : 'Submit Deposit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
