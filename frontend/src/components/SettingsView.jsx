import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Sun,
  Moon,
  Bell,
  Mail,
  MessageCircle,
  Send,
  ShieldCheck,
  Radio,
} from 'lucide-react';
import { memberAPI, notificationsAPI } from '../services/api';
import { getRoleLabel, isAdminOrChief } from '../utils/cooperative';
import { NOTIFICATION_CONTACTS } from '../data/mockData';

export default function SettingsView({
  currentUser,
  onUserUpdate,
  theme,
  onToggleTheme,
  wsConnected = false,
  onSendLocalTestNotification,
  policy,
  onSavePolicy,
  onNotify,
}) {
  const [phone, setPhone] = useState(currentUser?.phoneNumber || '');
  const [whatsapp, setWhatsapp] = useState(currentUser?.whatsappNumber || currentUser?.phoneNumber || '');
  const [emailEnabled, setEmailEnabled] = useState(currentUser?.emailNotificationsEnabled !== false);
  const [whatsappEnabled, setWhatsappEnabled] = useState(currentUser?.whatsappNotificationsEnabled !== false);
  const [inAppEnabled, setInAppEnabled] = useState(currentUser?.inAppNotificationsEnabled !== false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [testing, setTesting] = useState(false);
  const [channelStatus, setChannelStatus] = useState(null);

  const [policyForm, setPolicyForm] = useState(policy);
  const [savingPolicy, setSavingPolicy] = useState(false);

  useEffect(() => {
    setPhone(currentUser?.phoneNumber || '');
    setWhatsapp(currentUser?.whatsappNumber || currentUser?.phoneNumber || '');
    setEmailEnabled(currentUser?.emailNotificationsEnabled !== false);
    setWhatsappEnabled(currentUser?.whatsappNotificationsEnabled !== false);
    setInAppEnabled(currentUser?.inAppNotificationsEnabled !== false);
  }, [currentUser]);

  useEffect(() => {
    setPolicyForm(policy);
  }, [policy]);

  useEffect(() => {
    notificationsAPI
      .getStatus()
      .then((res) => setChannelStatus(res.data))
      .catch(() => setChannelStatus(null));
  }, []);

  const handleSavePreferences = async (e) => {
    e.preventDefault();
    setSavingPrefs(true);
    const payload = {
      phoneNumber: phone.trim(),
      whatsappNumber: whatsapp.trim() || phone.trim(),
      emailNotificationsEnabled: emailEnabled,
      whatsappNotificationsEnabled: whatsappEnabled,
      inAppNotificationsEnabled: inAppEnabled,
    };
    try {
      const res = await memberAPI.updatePreferences(payload);
      if (onUserUpdate) onUserUpdate(res.data);
      if (onNotify) onNotify('Notification & contact preferences saved.', 'success');
    } catch {
      const updated = { ...currentUser, ...payload };
      if (onUserUpdate) onUserUpdate(updated);
      if (onNotify) onNotify('Notification preferences saved (local session).', 'success');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleTestNotification = async () => {
    setTesting(true);
    try {
      const res = await notificationsAPI.sendTest();
      const d = res.data || {};
      const parts = [
        `WebSocket: ${d.websocketStatus || 'DELIVERED'}`,
        `Email: ${d.emailStatus || 'NOT_CONFIGURED'}`,
        `WhatsApp: ${d.whatsappStatus || 'NOT_CONFIGURED'}`,
      ];
      if (onNotify) onNotify(`Test dispatched — ${parts.join(' • ')}`, 'success');
    } catch {
      if (onSendLocalTestNotification) {
        onSendLocalTestNotification();
      } else if (onNotify) {
        onNotify('Simulated live notification delivered locally (backend offline).', 'info');
      }
    } finally {
      setTesting(false);
    }
  };

  const handlePolicySubmit = async (e) => {
    e.preventDefault();
    if (!onSavePolicy) return;
    setSavingPolicy(true);
    try {
      await onSavePolicy(policyForm);
    } finally {
      setSavingPolicy(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">
            Manage your {getRoleLabel(currentUser?.role)} profile, real-time WebSocket, WhatsApp &amp; Email notifications, and display theme.
          </p>
        </div>
      </div>

      <div className="grid-main-side">
        <div className="stack-md">
          {/* Notification Channels & WhatsApp/Email Preferences */}
          <form className="card" onSubmit={handleSavePreferences}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
              <div>
                <div className="card-title">Real-Time Notification Channels</div>
                <div className="card-subtitle">
                  System notification delivery is routed to the cooperative contacts below.
                </div>
              </div>
              <span className={`badge ${wsConnected ? 'badge-success' : 'badge-neutral'}`}>
                <Radio size={11} />
                {wsConnected ? 'WebSocket Connected' : 'Local Mode'}
              </span>
            </div>

            <div className="form-grid" style={{ marginBottom: '16px' }}>
              <div className="form-group">
                <label className="form-label">System notification email</label>
                <input
                  type="email"
                  className="form-input"
                  value={NOTIFICATION_CONTACTS.email}
                  disabled
                  style={{ opacity: 0.75 }}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Phone Number</label>
                <input
                  type="tel"
                  className="form-input"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+250 788 000 000"
                />
              </div>
              <div className="form-group form-span-2">
                <label className="form-label">WhatsApp delivery number</label>
                <input
                  type="tel"
                  className="form-input"
                  value={NOTIFICATION_CONTACTS.whatsapp}
                  disabled
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="+250 788 000 000"
                />
                <span className="form-hint">
                  Used for real-time share deposit confirmations, loan decisions, and installment reminders.
                </span>
              </div>
            </div>

            <div className="stack-sm" style={{ borderTop: '1px solid var(--border)', paddingTop: '14px' }}>
              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', padding: '6px 0' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Bell size={16} className="text-muted" />
                  <span>
                    <strong style={{ fontSize: '0.86rem' }}>In-App Real-Time Alerts (WebSocket)</strong>
                    <div className="form-hint">Instant push banners inside IKIMINA</div>
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={inAppEnabled}
                  onChange={(e) => setInAppEnabled(e.target.checked)}
                  style={{ width: '16px', height: '16px', accentColor: 'var(--brand)' }}
                />
              </label>

              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', padding: '6px 0' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <MessageCircle size={16} className="text-muted" />
                  <span>
                    <strong style={{ fontSize: '0.86rem' }}>WhatsApp Notifications</strong>
                    <div className="form-hint">
                      {channelStatus?.whatsappConfigured
                        ? 'Provider connected via Cloud API'
                        : 'Configure whatsapp.api.url & whatsapp.api.token on backend for live WhatsApp delivery'}
                    </div>
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={whatsappEnabled}
                  onChange={(e) => setWhatsappEnabled(e.target.checked)}
                  style={{ width: '16px', height: '16px', accentColor: 'var(--brand)' }}
                />
              </label>

              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', padding: '6px 0' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Mail size={16} className="text-muted" />
                  <span>
                    <strong style={{ fontSize: '0.86rem' }}>Email Notifications</strong>
                    <div className="form-hint">
                      {channelStatus?.emailConfigured
                        ? 'SMTP mail server connected'
                        : 'Configure spring.mail.* SMTP settings on backend for live email delivery'}
                    </div>
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={emailEnabled}
                  onChange={(e) => setEmailEnabled(e.target.checked)}
                  style={{ width: '16px', height: '16px', accentColor: 'var(--brand)' }}
                />
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginTop: '18px', paddingTop: '16px', borderTop: '1px solid var(--border)', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleTestNotification}
                disabled={testing}
              >
                <Send size={14} />
                <span>{testing ? 'Sending...' : 'Send Test Notification'}</span>
              </button>
              <button type="submit" className="btn btn-primary" disabled={savingPrefs}>
                <CheckCircle2 size={15} />
                <span>{savingPrefs ? 'Saving...' : 'Save Preferences'}</span>
              </button>
            </div>
          </form>

          {/* Admin / Chief Governance Policy */}
          {isAdminOrChief(currentUser?.role) && policyForm && (
            <form className="card" onSubmit={handlePolicySubmit}>
              <div className="card-title" style={{ marginBottom: '4px' }}>Cooperative Governance Policy</div>
              <p className="card-subtitle" style={{ marginBottom: '16px' }}>
                Updates default share price, borrowing limits, and cooperative interest rate.
              </p>
              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Default Share Price (RWF)</label>
                  <input
                    type="number"
                    min="500"
                    step="500"
                    className="form-input tabular"
                    value={policyForm.sharePriceRwf}
                    onChange={(e) => setPolicyForm({ ...policyForm, sharePriceRwf: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Max Loan Multiple (x Shares)</label>
                  <input
                    type="number"
                    min="1"
                    step="0.5"
                    className="form-input tabular"
                    value={policyForm.maxLoanMultiple}
                    onChange={(e) => setPolicyForm({ ...policyForm, maxLoanMultiple: parseFloat(e.target.value) || 1 })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Flat Loan Interest Rate (%)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    className="form-input tabular"
                    value={policyForm.interestRatePercent}
                    onChange={(e) => setPolicyForm({ ...policyForm, interestRatePercent: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Max Loan Tenure (Months)</label>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    className="form-input tabular"
                    value={policyForm.maxDurationMonths || 12}
                    onChange={(e) => setPolicyForm({ ...policyForm, maxDurationMonths: parseInt(e.target.value, 10) || 12 })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Default Late Fine (RWF)</label>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    className="form-input tabular"
                    value={policyForm.defaultLateFineRwf || 2000}
                    onChange={(e) => setPolicyForm({ ...policyForm, defaultLateFineRwf: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Cooperative Registration Code</label>
                  <input
                    type="text"
                    className="form-input mono"
                    value={policyForm.cooperativeCode || ''}
                    onChange={(e) => setPolicyForm({ ...policyForm, cooperativeCode: e.target.value })}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '18px', paddingTop: '14px', borderTop: '1px solid var(--border)' }}>
                <button type="submit" className="btn btn-primary" disabled={savingPolicy}>
                  <CheckCircle2 size={15} />
                  <span>{savingPolicy ? 'Saving...' : 'Save Policy'}</span>
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Display Appearance Side Panel */}
        <div className="stack-md">
          <div className="card">
            <div className="card-title" style={{ marginBottom: '6px' }}>Display Appearance</div>
            <p className="card-subtitle" style={{ marginBottom: '14px' }}>
              Switch between crisp White (light) and Black (dark) display themes.
            </p>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className={`btn ${theme === 'light' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => theme !== 'light' && onToggleTheme()}
                style={{ flex: 1 }}
              >
                <Sun size={15} />
                <span>White</span>
              </button>
              <button
                type="button"
                className={`btn ${theme === 'dark' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => theme !== 'dark' && onToggleTheme()}
                style={{ flex: 1 }}
              >
                <Moon size={15} />
                <span>Black</span>
              </button>
            </div>
          </div>

          <div className="card">
            <div className="card-title" style={{ marginBottom: '8px' }}>Account Summary</div>
            <div className="stack-sm" style={{ fontSize: '0.83rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="text-muted">Name</span>
                <span style={{ fontWeight: 500 }}>{currentUser?.fullName}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="text-muted">Role</span>
                <span className="badge badge-neutral">{getRoleLabel(currentUser?.role)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="text-muted">KYC Status</span>
                <span className="badge badge-success">{currentUser?.kycStatus || 'VERIFIED'}</span>
              </div>
            </div>
            <div className="callout" style={{ marginTop: '14px' }}>
              <ShieldCheck size={15} style={{ flexShrink: 0 }} />
              <span>Real-time updates push over WebSocket endpoint <span className="mono">/ws/notifications</span>.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

