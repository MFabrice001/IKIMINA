import React, { useState, useMemo } from 'react';
import {
  UserPlus,
  Users,
  ArrowLeft,
  Briefcase,
  Award,
} from 'lucide-react';
import { adminAPI } from '../../services/api';
import ReconciliationView from '../../components/ReconciliationView';
import ReportsView from '../../components/ReportsView';
import {
  formatRwf,
  formatDate,
  getInitials,
  getRoleLabel,
  getRoleBadgeClass,
  getStatusBadgeClass,
  computeSummaryFromData,
  buildUnifiedTransactions,
} from '../../utils/cooperative';

export default function AdminRoleView({
  currentTab,
  onTabChange,
  members,
  contributions,
  loans,
  repayments,
  auditLogs,
  policy,
  onRefresh,
  onLocalUpdate,
  onNotify,
}) {
  const [newMember, setNewMember] = useState({
    fullName: '',
    phoneNumber: '+250 788 ',
    email: '',
    role: 'ROLE_MEMBER',
    nationalId: '',
    initialSharesCount: '0',
  });
  const [savingMember, setSavingMember] = useState(false);

  const summary = useMemo(
    () => computeSummaryFromData(members, contributions, loans, repayments),
    [members, contributions, loans, repayments]
  );

  const systemTransactions = useMemo(
    () => buildUnifiedTransactions(contributions, loans, repayments),
    [contributions, loans, repayments]
  );

  const handleCreateMember = async (e) => {
    e.preventDefault();
    if (!newMember.fullName.trim() || !newMember.email.trim() || !newMember.phoneNumber.trim()) {
      onNotify('Full name, phone number, and email are required.', 'error');
      return;
    }

    setSavingMember(true);
    const payload = {
      fullName: newMember.fullName.trim(),
      phoneNumber: newMember.phoneNumber.trim(),
      email: newMember.email.trim().toLowerCase(),
      role: newMember.role,
      nationalId: newMember.nationalId.trim() || null,
      initialSharesCount: parseInt(newMember.initialSharesCount || '0', 10) || 0,
    };

    try {
      await adminAPI.createMember(payload);
      onNotify(`${payload.fullName} added as ${getRoleLabel(payload.role)}.`, 'success');
      if (onRefresh) await onRefresh();
    } catch (err) {
      const serverMsg = err.response?.data?.message;
      if (serverMsg && err.response?.status === 400) {
        onNotify(serverMsg, 'error');
        setSavingMember(false);
        return;
      }
      const sharePrice = Number(policy?.sharePriceRwf) || 5000;
      const created = {
        id: Date.now(),
        fullName: payload.fullName,
        phoneNumber: payload.phoneNumber,
        email: payload.email,
        role: payload.role,
        nationalId: payload.nationalId || `1199${String(Date.now()).slice(-12)}`,
        kycStatus: 'PENDING',
        totalSharesCount: payload.initialSharesCount,
        sharesBalance: payload.initialSharesCount * sharePrice,
        socialFundBalance: 0,
        active: true,
        createdAt: new Date().toISOString(),
      };
      if (onLocalUpdate) onLocalUpdate({ members: [created, ...members] });
      onNotify(`${payload.fullName} added as ${getRoleLabel(payload.role)} (local session).`, 'success');
    } finally {
      setSavingMember(false);
      setNewMember({
        fullName: '',
        phoneNumber: '+250 788 ',
        email: '',
        role: 'ROLE_MEMBER',
        nationalId: '',
        initialSharesCount: '0',
      });
      onTabChange('members');
    }
  };

  const handleKycToggle = async (member, nextStatus) => {
    try {
      await adminAPI.updateKyc(member.id, nextStatus);
      if (onRefresh) await onRefresh();
    } catch {
      if (onLocalUpdate) {
        onLocalUpdate({
          members: members.map((m) =>
            m.id === member.id ? { ...m, kycStatus: nextStatus } : m
          ),
        });
      }
    }
    onNotify(`KYC status for ${member.fullName} updated to ${nextStatus}.`, 'success');
  };

  const handleRoleChange = async (member, newRole) => {
    try {
      await adminAPI.updateMemberRole(member.id, newRole);
      if (onRefresh) await onRefresh();
    } catch {
      if (onLocalUpdate) {
        onLocalUpdate({
          members: members.map((m) => (m.id === member.id ? { ...m, role: newRole } : m)),
        });
      }
    }
    onNotify(`Role for ${member.fullName} updated to ${getRoleLabel(newRole)}.`, 'success');
  };

  const handleStatusToggle = async (member) => {
    const nextActive = !member.active;
    try {
      await adminAPI.toggleMemberStatus(member.id, nextActive);
      if (onRefresh) await onRefresh();
    } catch {
      if (onLocalUpdate) {
        onLocalUpdate({
          members: members.map((m) => (m.id === member.id ? { ...m, active: nextActive } : m)),
        });
      }
    }
    onNotify(`${member.fullName} marked as ${nextActive ? 'Active' : 'Suspended'}.`, 'info');
  };

  // ---------------- TAB: RECONCILIATION ----------------
  if (currentTab === 'reconciliation') {
    return (
      <ReconciliationView
        systemTransactions={systemTransactions}
        onNotify={onNotify}
      />
    );
  }

  // ---------------- TAB: REPORT ----------------
  if (
    currentTab === 'report' ||
    currentTab === 'reports' ||
    currentTab === 'all-transactions' ||
    currentTab === 'audit-log'
  ) {
    return (
      <ReportsView
        title="Report"
        subtitle="Complete cooperative transactions, credit requests with deadlines & profit, and audit trail."
        transactions={systemTransactions}
        loans={loans}
        auditLogs={auditLogs}
        showAuditTab
        policy={policy}
        onNotify={onNotify}
      />
    );
  }

  // ---------------- TAB: ADD MEMBER ----------------
  if (currentTab === 'add-member') {
    return (
      <div>
        <button
          type="button"
          className="breadcrumb-back"
          onClick={() => onTabChange('members')}
        >
          <ArrowLeft size={14} />
          <span>Back to Members</span>
        </button>

        <div className="page-header">
          <div>
            <h1 className="page-title">Add Member</h1>
            <p className="page-subtitle">
              Register a new cooperative member, accountant, admin, or chief account.
            </p>
          </div>
        </div>

        <div className="grid-main-side">
          <form className="card" onSubmit={handleCreateMember}>
            <div className="form-grid">
              <div className="form-group form-span-2">
                <label className="form-label">
                  Full Name <span className="form-required">*</span>
                </label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Eric Mugisha"
                  value={newMember.fullName}
                  onChange={(e) => setNewMember({ ...newMember, fullName: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">
                  Phone Number <span className="form-required">*</span>
                </label>
                <input
                  type="tel"
                  className="form-input"
                  placeholder="+250 788 000 000"
                  value={newMember.phoneNumber}
                  onChange={(e) => setNewMember({ ...newMember, phoneNumber: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">
                  Email Address <span className="form-required">*</span>
                </label>
                <input
                  type="email"
                  className="form-input"
                  placeholder="name@ikimina.rw"
                  value={newMember.email}
                  onChange={(e) => setNewMember({ ...newMember, email: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">
                  Role <span className="form-required">*</span>
                </label>
                <select
                  className="form-select"
                  value={newMember.role}
                  onChange={(e) => setNewMember({ ...newMember, role: e.target.value })}
                >
                  <option value="ROLE_MEMBER">Member</option>
                  <option value="ROLE_ACCOUNTANT">Accountant</option>
                  <option value="ROLE_ADMIN">Admin</option>
                  <option value="ROLE_CHIEF">Chief</option>
                </select>
                <span className="form-hint">
                  Assign cooperative access privileges accurately.
                </span>
              </div>

              <div className="form-group">
                <label className="form-label">National ID (Optional)</label>
                <input
                  type="text"
                  className="form-input mono"
                  placeholder="1199XXXXXXXXXXXX"
                  value={newMember.nationalId}
                  onChange={(e) => setNewMember({ ...newMember, nationalId: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Opening Shares Count (Optional)</label>
                <input
                  type="number"
                  min="0"
                  className="form-input tabular"
                  value={newMember.initialSharesCount}
                  onChange={(e) => setNewMember({ ...newMember, initialSharesCount: e.target.value })}
                />
                <span className="form-hint">
                  Unit price: {formatRwf(policy?.sharePriceRwf || 5000)}/share
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px', paddingTop: '16px', borderTop: '1px solid var(--border)' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onTabChange('members')}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={savingMember}>
                <UserPlus size={15} />
                <span>{savingMember ? 'Creating...' : 'Add Member'}</span>
              </button>
            </div>
          </form>

          <div className="card" style={{ height: 'fit-content' }}>
            <div className="card-title" style={{ marginBottom: '10px' }}>Role Permissions Summary</div>
            <div className="stack-sm" style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              <div><strong>Member:</strong> View personal shares, submit deposits, apply for loans, and pay installments.</div>
              <div><strong>Accountant:</strong> Record share deposits with proof, verify pending deposits, review loans, and reconcile Bank/MoMo statements.</div>
              <div><strong>Admin / Chief:</strong> Full governance access — manage members, roles, KYC status, policy settings, and reports.</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {currentTab === 'members' || currentTab === 'kyc'
              ? 'Members'
              : currentTab === 'staff-roles'
              ? 'Staff & Roles'
              : 'Admin Overview'}
          </h1>
          <p className="page-subtitle">
            {currentTab === 'members' || currentTab === 'kyc'
              ? 'Manage cooperative directory, KYC status, and role assignments.'
              : currentTab === 'staff-roles'
              ? 'Governance committee and role breakdown across the cooperative.'
              : 'Real-time cooperative health, liquidity pool, and recent ledger activity.'}
          </p>
        </div>

        <div className="page-actions">
          <button className="btn btn-primary" onClick={() => onTabChange('add-member')}>
            <UserPlus size={15} />
            <span>Add Member</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Members</div>
          <div className="kpi-value">{summary.totalMembersCount}</div>
          <div className="kpi-meta">
            {members.filter((m) => m.kycStatus === 'VERIFIED').length} KYC verified
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Net Group Pool</div>
          <div className="kpi-value">{formatRwf(summary.netLiquidCashPoolRwf)}</div>
          <div className="kpi-meta">Shares equity {formatRwf(summary.totalSharesEquityRwf)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Credits Active / Repaid</div>
          <div className="kpi-value">
            {loans.filter((l) => l.status === 'DISBURSED' || l.status === 'REPAID' || l.status === 'APPROVED').length}
          </div>
          <div className="kpi-meta">{summary.pendingLoansCount} awaiting review</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Pending Verifications</div>
          <div className="kpi-value">{summary.pendingContributionsCount}</div>
          <div className="kpi-meta">Deposits pending accountant sign-off</div>
        </div>
      </div>

      {/* ---------------- TAB: ADMIN OVERVIEW ---------------- */}
      {(currentTab === 'admin-dashboard' || currentTab === 'dashboard') && (
        <div className="grid-main-side">
          <div className="card card-flush">
            <div className="card-header">
              <div className="card-title">Cooperative Members</div>
              <button className="btn-link" onClick={() => onTabChange('members')}>
                View all ({members.length})
              </button>
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Member</th>
                    <th>Role</th>
                    <th className="col-num">Shares</th>
                    <th className="col-num">Balance</th>
                    <th>KYC</th>
                  </tr>
                </thead>
                <tbody>
                  {members.slice(0, 6).map((m) => (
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
                      <td><span className={getRoleBadgeClass(m.role)}>{getRoleLabel(m.role)}</span></td>
                      <td className="col-num">{m.totalSharesCount || 0}</td>
                      <td className="col-num" style={{ fontWeight: 600 }}>{formatRwf(m.sharesBalance || 0)}</td>
                      <td><span className={getStatusBadgeClass(m.kycStatus)}>{m.kycStatus}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="stack-md">
            <div className="card">
              <div className="card-header" style={{ padding: '0 0 12px', marginBottom: '12px' }}>
                <div className="card-title">Roles Breakdown</div>
              </div>
              <div className="stack-sm">
                {[
                  { label: 'Members', count: members.filter((m) => m.role === 'ROLE_MEMBER').length },
                  { label: 'Accountants', count: members.filter((m) => m.role === 'ROLE_ACCOUNTANT').length },
                  { label: 'Admins / Chiefs', count: members.filter((m) => m.role === 'ROLE_ADMIN' || m.role === 'ROLE_CHIEF').length },
                ].map((item) => {
                  const pct = members.length > 0 ? Math.round((item.count / members.length) * 100) : 0;
                  return (
                    <div key={item.label}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.83rem', marginBottom: '4px' }}>
                        <span>{item.label}</span>
                        <span className="tabular" style={{ fontWeight: 600 }}>{item.count} ({pct}%)</span>
                      </div>
                      <div className="progress-track">
                        <div className="progress-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="card card-flush">
              <div className="card-header">
                <div className="card-title">Recent Transactions</div>
                <button className="btn-link" onClick={() => onTabChange('report')}>
                  Open Report
                </button>
              </div>
              <div>
                {systemTransactions.slice(0, 4).map((t) => (
                  <div key={t.id} className="notif-row">
                    <div>
                      <div style={{ fontWeight: 500, fontSize: '0.84rem' }}>{t.description}</div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        {t.memberName} • {formatDate(t.date)}
                      </div>
                    </div>
                    <span
                      className="tabular"
                      style={{
                        fontWeight: 600,
                        fontSize: '0.84rem',
                        color: t.direction === 'CREDIT' ? 'var(--success-text)' : 'var(--danger-text)',
                      }}
                    >
                      {t.direction === 'CREDIT' ? '+' : '-'}{formatRwf(t.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- TAB: MEMBERS DIRECTORY ---------------- */}
      {(currentTab === 'members' || currentTab === 'kyc') && (
        <div className="card card-flush">
          <div className="card-header">
            <div className="card-title">All Members ({members.length})</div>
            <button className="btn btn-secondary btn-sm" onClick={() => onTabChange('add-member')}>
              <UserPlus size={14} />
              <span>Add Member</span>
            </button>
          </div>

          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Phone &amp; Email</th>
                  <th>Role</th>
                  <th className="col-num">Shares</th>
                  <th className="col-num">Value</th>
                  <th>KYC Status</th>
                  <th>Account</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span className="avatar">{getInitials(m.fullName)}</span>
                        <div>
                          <div style={{ fontWeight: 500 }}>{m.fullName}</div>
                          <div className="mono text-muted" style={{ fontSize: '0.72rem' }}>
                            {m.nationalId || '—'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div style={{ fontSize: '0.83rem' }}>{m.phoneNumber || '—'}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{m.email}</div>
                    </td>
                    <td>
                      <select
                        className="form-select"
                        style={{ height: '30px', fontSize: '0.78rem', width: '126px' }}
                        value={m.role}
                        onChange={(e) => handleRoleChange(m, e.target.value)}
                      >
                        <option value="ROLE_MEMBER">Member</option>
                        <option value="ROLE_ACCOUNTANT">Accountant</option>
                        <option value="ROLE_ADMIN">Admin</option>
                        <option value="ROLE_CHIEF">Chief</option>
                      </select>
                    </td>
                    <td className="col-num">{m.totalSharesCount || 0}</td>
                    <td className="col-num" style={{ fontWeight: 600 }}>{formatRwf(m.sharesBalance || 0)}</td>
                    <td>
                      <button
                        type="button"
                        className={getStatusBadgeClass(m.kycStatus)}
                        style={{ cursor: 'pointer' }}
                        title="Click to toggle KYC verification"
                        onClick={() =>
                          handleKycToggle(m, m.kycStatus === 'VERIFIED' ? 'PENDING' : 'VERIFIED')
                        }
                      >
                        <span className="badge-dot" />
                        {m.kycStatus}
                      </button>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`btn btn-sm ${m.active === false ? 'btn-success' : 'btn-danger'}`}
                        onClick={() => handleStatusToggle(m)}
                      >
                        {m.active === false ? 'Activate' : 'Suspend'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ---------------- TAB: STAFF & ROLES ---------------- */}
      {currentTab === 'staff-roles' && (
        <div className="kpi-grid kpi-grid-3">
          {[
            {
              title: 'Chief / Admin',
              icon: Award,
              desc: 'Executive oversight, member onboarding, role management, KYC verification, and financial reporting.',
              list: members.filter((m) => m.role === 'ROLE_ADMIN' || m.role === 'ROLE_CHIEF'),
            },
            {
              title: 'Accountants',
              icon: Briefcase,
              desc: 'Share deposit posting with proof documents, loan underwriting, and Bank/MoMo reconciliation.',
              list: members.filter((m) => m.role === 'ROLE_ACCOUNTANT'),
            },
            {
              title: 'Members',
              icon: Users,
              desc: 'Contribute shares and social fund savings, apply for cooperative credit, and pay installments.',
              list: members.filter((m) => m.role === 'ROLE_MEMBER'),
            },
          ].map((group) => {
            const Icon = group.icon;
            return (
              <div key={group.title} className="card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Icon size={18} className="text-muted" />
                    <span className="card-title">{group.title}</span>
                  </div>
                  <span className="badge badge-neutral">{group.list.length}</span>
                </div>
                <p style={{ fontSize: '0.81rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
                  {group.desc}
                </p>
                <div className="stack-sm">
                  {group.list.slice(0, 5).map((u) => (
                    <div key={u.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.83rem' }}>
                      <span className="avatar" style={{ width: '26px', height: '26px', fontSize: '0.68rem' }}>
                        {getInitials(u.fullName)}
                      </span>
                      <span style={{ fontWeight: 500 }}>{u.fullName}</span>
                    </div>
                  ))}
                  {group.list.length > 5 && (
                    <div className="text-muted" style={{ fontSize: '0.76rem' }}>
                      +{group.list.length - 5} more members
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
