import React, { useState, useRef, useEffect } from 'react';
import {
  Bell,
  Menu,
  Sun,
  Moon,
  CheckCircle2,
  Shield,
  Briefcase,
  UserCheck,
  Award,
  ChevronDown,
} from 'lucide-react';
import { authAPI } from '../services/api';
import { getInitials, getRoleLabel, DEFAULT_USERS } from '../utils/cooperative';

export default function Header({
  currentUser,
  onUserChange,
  currentTab,
  onTabChange,
  onToggleSidebar,
  unreadNotificationsCount = 0,
  theme,
  onToggleTheme,
  wsConnected = false,
  availableUsers = DEFAULT_USERS,
}) {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [switching, setSwitching] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setIsProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const demoList = availableUsers.length > 0 ? availableUsers : DEFAULT_USERS;
  const activeUser = currentUser || demoList[0];

  const handleSwitchRole = async (user) => {
    setSwitching(true);
    try {
      const res = await authAPI.switchDemoUser(user.email);
      const { token, user: serverUser } = res.data;
      localStorage.setItem('ikimina_token', token);
      localStorage.setItem('ikimina_user', JSON.stringify(serverUser));
      onUserChange(serverUser);
    } catch {
      localStorage.setItem('ikimina_user', JSON.stringify(user));
      onUserChange(user);
    } finally {
      setSwitching(false);
      setIsProfileOpen(false);
    }
  };

  const renderRoleIcon = (role) => {
    if (role === 'ROLE_CHIEF' || role === 'ROLE_ADMIN') {
      return <Award size={15} style={{ color: 'var(--warning-text)' }} />;
    }
    if (role === 'ROLE_ACCOUNTANT') {
      return <Briefcase size={15} style={{ color: 'var(--info-text)' }} />;
    }
    return <UserCheck size={15} style={{ color: 'var(--success-text)' }} />;
  };

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="icon-btn"
          onClick={onToggleSidebar}
          title="Toggle navigation"
          aria-label="Toggle navigation"
        >
          <Menu size={17} />
        </button>

        <span className="ws-status-pill" title="Real-time WebSocket notification channel status">
          <span className={`ws-dot ${wsConnected ? 'live' : ''}`} />
          <span>{wsConnected ? 'Live Sync' : 'Offline Sync'}</span>
        </span>
      </div>

      <div className="topbar-right">
        {/* Display Theme Switcher (Black / White) */}
        <button
          type="button"
          className="theme-toggle-btn"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to light display' : 'Switch to dark display'}
          aria-label="Toggle display theme"
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          <span>{theme === 'dark' ? 'White' : 'Black'}</span>
        </button>

        {/* Notifications Icon — opens full Notifications tab */}
        <button
          type="button"
          className={`icon-btn ${currentTab === 'notifications' ? 'active' : ''}`}
          onClick={() => onTabChange('notifications')}
          title="Notifications"
          aria-label="Open notifications"
        >
          <Bell size={16} />
          {unreadNotificationsCount > 0 && (
            <span className="notif-count-badge">
              {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
            </span>
          )}
        </button>

        {/* User Profile & Role Switcher */}
        <div ref={menuRef} style={{ position: 'relative' }}>
          <button
            type="button"
            className="profile-btn"
            onClick={() => setIsProfileOpen((prev) => !prev)}
            aria-expanded={isProfileOpen}
          >
            <span className="profile-initials">{getInitials(activeUser.fullName)}</span>
            <span className="profile-btn-name">{activeUser.fullName}</span>
            <ChevronDown size={14} className="text-muted" />
          </button>

          {isProfileOpen && (
            <div className="dropdown-menu">
              <div className="dropdown-header">
                <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                  {activeUser.fullName}
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginBottom: '6px' }}>
                  {activeUser.email}
                </div>
                <span className="badge badge-success">
                  <Shield size={11} />
                  {getRoleLabel(activeUser.role)} • KYC {activeUser.kycStatus || 'VERIFIED'}
                </span>
              </div>

              <div className="dropdown-section-label">Switch account</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', maxHeight: '260px', overflowY: 'auto' }}>
                {demoList.map((u) => {
                  const isActive = activeUser.email === u.email;
                  return (
                    <button
                      type="button"
                      key={u.id || u.email}
                      className={`dropdown-item ${isActive ? 'active' : ''}`}
                      onClick={() => handleSwitchRole(u)}
                      disabled={switching}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                        {renderRoleIcon(u.role)}
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: '0.82rem',
                              fontWeight: isActive ? 600 : 500,
                              color: 'var(--text-primary)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {u.fullName}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            {getRoleLabel(u.role)}
                          </div>
                        </div>
                      </div>
                      {isActive && <CheckCircle2 size={15} style={{ color: 'var(--brand-soft-text)', flexShrink: 0 }} />}
                    </button>
                  );
                })}
              </div>

              <div className="dropdown-footer">
                <button
                  type="button"
                  className="btn-link"
                  onClick={() => {
                    setIsProfileOpen(false);
                    onTabChange('settings');
                  }}
                >
                  Open Settings
                </button>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  RCA Coop
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
