import React, { useState, useRef, useEffect } from 'react';
import {
  LayoutDashboard,
  PieChart,
  CreditCard,
  Users,
  ShieldCheck,
  FileBarChart2,
  Briefcase,
  Layers,
  Settings,
  ArrowLeftRight,
  PlusSquare,
  UserPlus,
  MoreVertical,
  Landmark,
  MessageCircle,
  Sun,
  Moon,
  Monitor,
  LogOut,
} from 'lucide-react';
import ikiminaLogo from '../images/Ikimina Logo.jpeg';
import { getInitials, getRoleLabel, isAdminOrChief } from '../utils/cooperative';

export default function Sidebar({
  currentUser,
  currentTab,
  onTabChange,
  isOpen,
  isDesktopCollapsed,
  onCloseMobile,
  pendingCounts = {},
  sidebarWidth = 248,
  onResizeWidth,
  theme = 'light',
  themeMode = theme,
  onSetThemeMode,
  onOpenChat,
  onLogout,
}) {
  const user = currentUser || { fullName: 'Member', role: 'ROLE_MEMBER' };
  const role = user.role || 'ROLE_MEMBER';
  const [resizing, setResizing] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef(null);
  const startXRef = useRef(0);
  const startWidthRef = useRef(sidebarWidth);

  useEffect(() => {
    if (!resizing) return undefined;

    const handleMove = (e) => {
      const delta = e.clientX - startXRef.current;
      const next = Math.min(420, Math.max(200, startWidthRef.current + delta));
      if (onResizeWidth) onResizeWidth(next);
    };

    const handleUp = () => {
      setResizing(false);
    };

    document.addEventListener('mousemove', handleMove);
    document.addEventListener('mouseup', handleUp);
    return () => {
      document.removeEventListener('mousemove', handleMove);
      document.removeEventListener('mouseup', handleUp);
    };
  }, [resizing, onResizeWidth]);

  const handleStartResize = (e) => {
    e.preventDefault();
    startXRef.current = e.clientX;
    startWidthRef.current = sidebarWidth;
    setResizing(true);
  };

  const handleSelect = (tab) => {
    setProfileMenuOpen(false);
    onTabChange(tab);
    if (onCloseMobile) onCloseMobile();
  };

  useEffect(() => {
    if (!profileMenuOpen) return undefined;
    const closeOutside = (event) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) setProfileMenuOpen(false);
    };
    const closeEscape = (event) => {
      if (event.key === 'Escape') setProfileMenuOpen(false);
    };
    document.addEventListener('mousedown', closeOutside);
    document.addEventListener('keydown', closeEscape);
    return () => {
      document.removeEventListener('mousedown', closeOutside);
      document.removeEventListener('keydown', closeEscape);
    };
  }, [profileMenuOpen]);

  const renderItem = (id, label, Icon, badge = null, matchTabs = []) => {
    const active = currentTab === id || matchTabs.includes(currentTab);
    return (
      <button
        key={id}
        type="button"
        className={`nav-item ${active ? 'active' : ''}`}
        onClick={() => handleSelect(id)}
      >
        <Icon size={17} strokeWidth={1.85} style={{ flexShrink: 0 }} />
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
        {badge > 0 && <span className="nav-item-badge">{badge}</span>}
      </button>
    );
  };

  return (
    <>
      <div
        className={`sidebar-backdrop ${isOpen ? 'visible' : ''}`}
        onClick={onCloseMobile}
      />
      <aside
        className={`sidebar ${isOpen ? 'mobile-open' : ''} ${isDesktopCollapsed ? 'desktop-collapsed' : ''} ${resizing ? 'resizing' : ''}`}
        style={{
          '--sidebar-width': `${sidebarWidth}px`,
          width: `${sidebarWidth}px`,
          marginLeft: isDesktopCollapsed ? `-${sidebarWidth}px` : undefined,
        }}
      >
        <div className="sidebar-top">
          <div className="sidebar-brand">
            <img src={ikiminaLogo} alt="IKIMINA Logo" className="brand-logo-img" />
            <div style={{ minWidth: 0 }}>
              <div className="brand-name">IKIMINA</div>
              <div className="brand-sub">Community Savings &amp; Trust</div>
            </div>
          </div>

          <nav className="sidebar-nav" aria-label="Primary navigation">
            <div className="nav-section-label">Workspace</div>

            {role === 'ROLE_MEMBER' && (
              <>
                {renderItem('dashboard', 'Overview', LayoutDashboard)}
                {renderItem('contributions', 'My Shares', PieChart, null, ['my-shares'])}
                {renderItem('loans', 'Credits & Loans', CreditCard, null, ['credits', 'pay-installment'])}
                {renderItem('report', 'Report', FileBarChart2, null, ['reports'])}
              </>
            )}

            {role === 'ROLE_ACCOUNTANT' && (
              <>
                {renderItem('treasurer', 'Overview', LayoutDashboard, null, ['dashboard'])}
                {renderItem('manage-shares', 'Manage Shares', Layers, pendingCounts.contributions || null, ['ledger'])}
                {renderItem('add-share', 'Add Share', PlusSquare)}
                {renderItem('credit-approvals', 'Credit Approvals', ShieldCheck, pendingCounts.loans || null)}
                {renderItem('reconciliation', 'Reconciliation', ArrowLeftRight)}
                {renderItem('reports', 'Report', FileBarChart2, null, ['report'])}
              </>
            )}

            {isAdminOrChief(role) && (
              <>
                {renderItem('admin-dashboard', 'Overview', LayoutDashboard, null, ['dashboard'])}
                {renderItem('members', 'Members', Users, null, ['kyc'])}
                {renderItem('add-member', 'Add Member', UserPlus)}
                {renderItem('staff-roles', 'Staff & Roles', Briefcase)}
                {renderItem('report', 'Report', FileBarChart2, null, ['all-transactions', 'audit-log', 'reports'])}
                {renderItem('reconciliation', 'Reconciliation', ArrowLeftRight)}
                {renderItem('settings', 'Settings', Settings, null, ['policy'])}
              </>
            )}
          </nav>
        </div>

        {/* Bottom Profile with three-dots menu to open corresponding Settings */}
        <div className="sidebar-footer-wrap" ref={profileMenuRef}>
        {profileMenuOpen && (
          <div className="profile-actions-menu" role="menu" aria-label="Profile menu">
            <button type="button" className="profile-menu-item" role="menuitem" onClick={() => handleSelect('settings')}>
              <Settings size={15} /><span>Settings</span>
            </button>
            <button type="button" className="profile-menu-item" role="menuitem" onClick={() => handleSelect('settings')}>
              <Landmark size={15} /><span>Money accounts</span>
            </button>
            <button type="button" className="profile-menu-item" role="menuitem" onClick={() => { setProfileMenuOpen(false); onOpenChat?.(); }}>
              <MessageCircle size={15} /><span>Chat for help</span>
            </button>
            <div className="profile-menu-divider" />
            <div className="profile-menu-caption">Appearance</div>
            <div className="appearance-picker" role="group" aria-label="Appearance">
              <button type="button" className={themeMode === 'system' ? 'selected' : ''} onClick={() => onSetThemeMode?.('system')}><Monitor size={13} /><span>System</span></button>
              <button type="button" className={themeMode === 'light' ? 'selected' : ''} onClick={() => onSetThemeMode?.('light')}><Sun size={13} /><span>Light</span></button>
              <button type="button" className={themeMode === 'dark' ? 'selected' : ''} onClick={() => onSetThemeMode?.('dark')}><Moon size={13} /><span>Dark</span></button>
            </div>
            <div className="profile-menu-divider" />
            <button type="button" className="profile-menu-item" role="menuitem" onClick={() => { setProfileMenuOpen(false); onLogout?.(); }}>
              <LogOut size={15} /><span>Log out</span>
            </button>
          </div>
        )}
        <div className="sidebar-footer">
          <div className="sidebar-avatar">{getInitials(user.fullName)}</div>
          <div className="sidebar-user-meta">
            <div className="sidebar-user-name">{user.fullName}</div>
            <div className="sidebar-user-role">{getRoleLabel(role)}</div>
          </div>
          <button
            type="button"
            className="sidebar-footer-btn"
            onClick={() => setProfileMenuOpen((open) => !open)}
            title="Profile menu"
            aria-label="Open profile menu"
            aria-expanded={profileMenuOpen}
          >
            <MoreVertical size={16} />
          </button>
        </div>
        </div>

        {/* Draggable Sidebar Width Resize Handle */}
        <div
          className="sidebar-resize-handle"
          onMouseDown={handleStartResize}
          onDoubleClick={() => onResizeWidth && onResizeWidth(248)}
          title="Drag to resize sidebar (double-click to reset)"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize sidebar"
        />
      </aside>
    </>
  );
}
