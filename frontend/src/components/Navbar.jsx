import React, { useState, useEffect } from 'react';
import { authAPI } from '../services/api';
import { Shield, UserCheck, Award, Briefcase, RefreshCw, Users, FileText, PieChart } from 'lucide-react';

export default function Navbar({ currentUser, onUserChange, currentTab, onTabChange }) {
  const [demoUsers, setDemoUsers] = useState([]);
  const [loadingSwitch, setLoadingSwitch] = useState(false);

  useEffect(() => {
    authAPI.getDemoUsers()
      .then(res => setDemoUsers(res.data))
      .catch(err => console.error("Error loading demo users:", err));
  }, []);

  const handleSwitchRole = async (email) => {
    setLoadingSwitch(true);
    try {
      const res = await authAPI.switchDemoUser(email);
      const { token, user } = res.data;
      localStorage.setItem('ikimina_token', token);
      localStorage.setItem('ikimina_user', JSON.stringify(user));
      onUserChange(user);
    } catch (err) {
      console.error("Failed to switch demo user:", err);
      alert("Error switching demo user. Please make sure the Spring Boot backend is running!");
    } finally {
      setLoadingSwitch(false);
    }
  };

  const getRoleBadgeColor = (role) => {
    if (role === 'ROLE_ADMIN') return { bg: '#FEF3C7', color: '#92400E' };
    if (role === 'ROLE_ACCOUNTANT') return { bg: '#DBEAFE', color: '#1E40AF' };
    return { bg: '#D1FAE5', color: '#065F46' };
  };

  const roleLabels = {
    ROLE_MEMBER: 'Member',
    ROLE_ACCOUNTANT: 'Accountant',
    ROLE_ADMIN: 'Chief'
  };

  return (
    <>
      <header className="app-header">
        <div className="header-container">
          <div className="brand-section">
            <div className="brand-title">
              <Shield size={24} color="#F59E0B" />
              <span>IKIMINA</span>
              <span className="bnr-badge">Rwandan Digital Cooperative</span>
            </div>
          </div>

          {/* Demo Quick Role Switcher Bar */}
          <div className="role-switcher">
            <span className="role-switcher-label">DEMO ROLES:</span>
            {demoUsers.map(u => {
              const isActive = currentUser && currentUser.email === u.email;
              return (
                <button
                  key={u.id}
                  className={`role-btn ${isActive ? 'active' : ''}`}
                  onClick={() => handleSwitchRole(u.email)}
                  disabled={loadingSwitch}
                  title={`Switch to ${u.fullName} (${roleLabels[u.role]})`}
                >
                  {u.role === 'ROLE_ADMIN' && <Award size={13} />}
                  {u.role === 'ROLE_ACCOUNTANT' && <Briefcase size={13} />}
                  {u.role === 'ROLE_MEMBER' && <UserCheck size={13} />}
                  <span>{u.fullName.split(' ')[0]}</span>
                  <span style={{ opacity: 0.8, fontSize: '0.68rem' }}>({roleLabels[u.role]})</span>
                </button>
              );
            })}
          </div>

          {/* Current Active User Pill */}
          {currentUser && (
            <div className="user-profile-pill">
              <span style={{ fontWeight: 600 }}>{currentUser.fullName}</span>
              <span
                className="user-role-tag"
                style={{
                  backgroundColor: getRoleBadgeColor(currentUser.role).bg,
                  color: getRoleBadgeColor(currentUser.role).color
                }}
              >
                {roleLabels[currentUser.role]}
              </span>
            </div>
          )}
        </div>
      </header>

      {/* Role-Specific Navigation Tabs */}
      {currentUser && (
        <nav className="sub-nav">
          <div className="sub-nav-container">
            {currentUser.role === 'ROLE_MEMBER' && (
              <>
                <div
                  className={`sub-nav-link ${currentTab === 'dashboard' ? 'active' : ''}`}
                  onClick={() => onTabChange('dashboard')}
                >
                  <PieChart size={17} />
                  <span>My Equity &amp; Savings</span>
                </div>
                <div
                  className={`sub-nav-link ${currentTab === 'contributions' ? 'active' : ''}`}
                  onClick={() => onTabChange('contributions')}
                >
                  <RefreshCw size={17} />
                  <span>Contributions (Umusanzu)</span>
                </div>
                <div
                  className={`sub-nav-link ${currentTab === 'loans' ? 'active' : ''}`}
                  onClick={() => onTabChange('loans')}
                >
                  <FileText size={17} />
                  <span>Loans (Inguzanyo)</span>
                </div>
              </>
            )}

            {currentUser.role === 'ROLE_ACCOUNTANT' && (
              <>
                <div
                  className={`sub-nav-link ${currentTab === 'treasurer' ? 'active' : ''}`}
                  onClick={() => onTabChange('treasurer')}
                >
                  <PieChart size={17} />
                  <span>Treasurer Dashboard</span>
                </div>
                <div
                  className={`sub-nav-link ${currentTab === 'verify-contributions' ? 'active' : ''}`}
                  onClick={() => onTabChange('verify-contributions')}
                >
                  <RefreshCw size={17} />
                  <span>Contribution Verifications</span>
                </div>
                <div
                  className={`sub-nav-link ${currentTab === 'underwriting' ? 'active' : ''}`}
                  onClick={() => onTabChange('underwriting')}
                >
                  <FileText size={17} />
                  <span>Loan Underwriting</span>
                </div>
                <div
                  className={`sub-nav-link ${currentTab === 'ledger' ? 'active' : ''}`}
                  onClick={() => onTabChange('ledger')}
                >
                  <Users size={17} />
                  <span>Group Ledger &amp; Cashbook</span>
                </div>
              </>
            )}

            {currentUser.role === 'ROLE_ADMIN' && (
              <>
                <div
                  className={`sub-nav-link ${currentTab === 'admin-dashboard' ? 'active' : ''}`}
                  onClick={() => onTabChange('admin-dashboard')}
                >
                  <Users size={17} />
                  <span>Member KYC &amp; Governance</span>
                </div>
                <div
                  className={`sub-nav-link ${currentTab === 'policy' ? 'active' : ''}`}
                  onClick={() => onTabChange('policy')}
                >
                  <FileText size={17} />
                  <span>Cooperative Policies</span>
                </div>
                <div
                  className={`sub-nav-link ${currentTab === 'audit-log' ? 'active' : ''}`}
                  onClick={() => onTabChange('audit-log')}
                >
                  <Shield size={17} />
                  <span>System Audit Log</span>
                </div>
              </>
            )}
          </div>
        </nav>
      )}
    </>
  );
}
