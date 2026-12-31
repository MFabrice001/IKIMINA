import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import NotificationsView from './components/NotificationsView';
import SettingsView from './components/SettingsView';
import AIChatAssistant from './components/AIChatAssistant';
import MemberRoleView from './pages/Member/MemberRoleView';
import AccountantRoleView from './pages/Accountant/AccountantRoleView';
import AdminRoleView from './pages/Admin/AdminRoleView';
import { authAPI, memberAPI, accountantAPI, adminAPI, auditAPI } from './services/api';
import {
  DEFAULT_USERS,
  DEFAULT_CONTRIBUTIONS,
  DEFAULT_LOANS,
  DEFAULT_REPAYMENTS,
  DEFAULT_AUDIT_LOGS,
  DEFAULT_POLICY,
  DEFAULT_NOTIFICATIONS,
  isAdminOrChief,
  isStaffRole,
  formatRwf,
} from './utils/cooperative';

export default function App() {
  const [themeMode, setThemeMode] = useState(() => localStorage.getItem('ikimina_theme_mode') || localStorage.getItem('ikimina_theme') || 'light');
  const [theme, setTheme] = useState(() => {
    const savedMode = localStorage.getItem('ikimina_theme_mode') || localStorage.getItem('ikimina_theme') || 'light';
    return savedMode === 'system'
      ? (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : savedMode;
  });
  const [chatOpenSignal, setChatOpenSignal] = useState(0);
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const saved = parseInt(localStorage.getItem('ikimina_sidebar_width') || '248', 10);
    return Number.isNaN(saved) ? 248 : Math.min(420, Math.max(200, saved));
  });
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('ikimina_user');
      return saved ? JSON.parse(saved) : DEFAULT_USERS[2];
    } catch {
      return DEFAULT_USERS[2];
    }
  });
  const [currentTab, setCurrentTab] = useState(() => {
    const role = (() => {
      try {
        return JSON.parse(localStorage.getItem('ikimina_user'))?.role;
      } catch {
        return 'ROLE_MEMBER';
      }
    })();
    if (role === 'ROLE_ACCOUNTANT') return 'treasurer';
    if (isAdminOrChief(role)) return 'admin-dashboard';
    return 'dashboard';
  });
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isDesktopCollapsed, setIsDesktopCollapsed] = useState(false);

  // Shared live state
  const [members, setMembers] = useState(DEFAULT_USERS);
  const [contributions, setContributions] = useState(DEFAULT_CONTRIBUTIONS);
  const [loans, setLoans] = useState(DEFAULT_LOANS);
  const [repayments, setRepayments] = useState(DEFAULT_REPAYMENTS);
  const [auditLogs, setAuditLogs] = useState(DEFAULT_AUDIT_LOGS);
  const [policy, setPolicy] = useState(DEFAULT_POLICY);
  const [liveNotifications, setLiveNotifications] = useState([]);
  const [wsConnected, setWsConnected] = useState(false);
  const [readNotifIds, setReadNotifIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('ikimina_read_notifs') || '[]');
    } catch {
      return [];
    }
  });
  const [toasts, setToasts] = useState([]);
  const wsRef = useRef(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('ikimina_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('ikimina_theme_mode', themeMode);
    if (themeMode !== 'system') return undefined;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const syncTheme = (event) => setTheme(event.matches ? 'dark' : 'light');
    syncTheme(media);
    media.addEventListener?.('change', syncTheme);
    return () => media.removeEventListener?.('change', syncTheme);
  }, [themeMode]);

  const handleSetThemeMode = (mode) => {
    setThemeMode(mode);
    if (mode === 'system') setTheme(window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    else setTheme(mode);
  };

  const handleLogout = () => {
    localStorage.removeItem('ikimina_token');
    localStorage.removeItem('ikimina_user');
    setCurrentUser(DEFAULT_USERS[2]);
    setCurrentTab('dashboard');
  };

  useEffect(() => {
    localStorage.setItem('ikimina_sidebar_width', String(sidebarWidth));
  }, [sidebarWidth]);

  useEffect(() => {
    localStorage.setItem('ikimina_read_notifs', JSON.stringify(readNotifIds));
  }, [readNotifIds]);

  const notify = useCallback((message, kind = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, kind }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  // Real-time WebSocket connection for push notifications
  useEffect(() => {
    if (!currentUser?.email) return undefined;
    let cancelled = false;
    let pingTimer = null;
    let retryTimer = null;

    const connect = () => {
      if (cancelled) return;
      const token = localStorage.getItem('ikimina_token') || '';
      const params = new URLSearchParams({
        token,
        email: currentUser.email,
        role: currentUser.role || 'ROLE_MEMBER',
      });
      try {
        const ws = new WebSocket(`ws://localhost:8080/ws/notifications?${params.toString()}`);
        wsRef.current = ws;

        ws.onopen = () => {
          if (cancelled) return;
          setWsConnected(true);
          pingTimer = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send('PING');
            }
          }, 25000);
        };

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
            if (msg.type === 'NOTIFICATION') {
              setLiveNotifications((prev) => [
                {
                  id: msg.id || `ws-${Date.now()}`,
                  title: msg.title,
                  message: msg.message,
                  category: msg.category || 'SYSTEM',
                  date: msg.date || new Date().toISOString(),
                  read: false,
                  actionTab: msg.actionTab,
                  actionLabel: msg.actionLabel,
                },
                ...prev,
              ]);
              notify(`${msg.title}: ${msg.message}`, 'info');
            }
          } catch {
            // ignore non-JSON frames
          }
        };

        ws.onclose = () => {
          if (pingTimer) clearInterval(pingTimer);
          if (!cancelled) {
            setWsConnected(false);
            retryTimer = setTimeout(connect, 8000);
          }
        };

        ws.onerror = () => {
          ws.close();
        };
      } catch {
        setWsConnected(false);
      }
    };

    connect();

    return () => {
      cancelled = true;
      if (pingTimer) clearInterval(pingTimer);
      if (retryTimer) clearTimeout(retryTimer);
      if (wsRef.current) wsRef.current.close();
    };
  }, [currentUser?.email, currentUser?.role, notify]);

  const loadWorkspaceData = useCallback(async (userOverride) => {
    const targetUser = userOverride || currentUser;
    const role = targetUser?.role || 'ROLE_MEMBER';

    try {
      const usersRes = await authAPI.getDemoUsers();
      if (Array.isArray(usersRes.data) && usersRes.data.length > 0) {
        setMembers(usersRes.data);
      }
    } catch {
      // backend offline
    }

    const token = localStorage.getItem('ikimina_token');
    if (!token) return;

    try {
      if (isAdminOrChief(role)) {
        const [memRes, cRes, lRes, rRes, aRes, pRes] = await Promise.allSettled([
          adminAPI.getMembers(),
          adminAPI.getContributions(),
          adminAPI.getLoans(),
          adminAPI.getRepayments(),
          auditAPI.getLogs(),
          adminAPI.getPolicy(),
        ]);
        if (memRes.status === 'fulfilled' && Array.isArray(memRes.value.data)) setMembers(memRes.value.data);
        if (cRes.status === 'fulfilled' && Array.isArray(cRes.value.data)) setContributions(cRes.value.data);
        if (lRes.status === 'fulfilled' && Array.isArray(lRes.value.data)) setLoans(lRes.value.data);
        if (rRes.status === 'fulfilled' && Array.isArray(rRes.value.data)) setRepayments(rRes.value.data);
        if (aRes.status === 'fulfilled' && Array.isArray(aRes.value.data)) setAuditLogs(aRes.value.data);
        if (pRes.status === 'fulfilled' && pRes.value.data) setPolicy(pRes.value.data);
      } else if (role === 'ROLE_ACCOUNTANT') {
        const [memRes, cRes, lRes, rRes, pRes] = await Promise.allSettled([
          accountantAPI.getMembers(),
          accountantAPI.getContributions(),
          accountantAPI.getLoans(),
          accountantAPI.getRepayments(),
          accountantAPI.getPolicy(),
        ]);
        if (memRes.status === 'fulfilled' && Array.isArray(memRes.value.data)) setMembers(memRes.value.data);
        if (cRes.status === 'fulfilled' && Array.isArray(cRes.value.data)) setContributions(cRes.value.data);
        if (lRes.status === 'fulfilled' && Array.isArray(lRes.value.data)) setLoans(lRes.value.data);
        if (rRes.status === 'fulfilled' && Array.isArray(rRes.value.data)) setRepayments(rRes.value.data);
        if (pRes.status === 'fulfilled' && pRes.value.data) setPolicy(pRes.value.data);
      } else {
        const [meRes, cRes, lRes, rRes] = await Promise.allSettled([
          memberAPI.getProfile(),
          memberAPI.getContributions(),
          memberAPI.getLoans(),
          memberAPI.getMyRepayments(),
        ]);
        if (meRes.status === 'fulfilled' && meRes.value.data) {
          setCurrentUser(meRes.value.data);
          localStorage.setItem('ikimina_user', JSON.stringify(meRes.value.data));
        }
        if (cRes.status === 'fulfilled' && Array.isArray(cRes.value.data)) setContributions(cRes.value.data);
        if (lRes.status === 'fulfilled' && Array.isArray(lRes.value.data)) setLoans(lRes.value.data);
        if (rRes.status === 'fulfilled' && Array.isArray(rRes.value.data)) setRepayments(rRes.value.data);
      }
    } catch {
      // ignore offline hydration errors
    }
  }, [currentUser]);

  useEffect(() => {
    const boot = async () => {
      try {
        const existingToken = localStorage.getItem('ikimina_token');
        if (!existingToken) {
          const res = await authAPI.switchDemoUser('marie.uwase@ikimina.rw');
          const { token, user } = res.data;
          localStorage.setItem('ikimina_token', token);
          localStorage.setItem('ikimina_user', JSON.stringify(user));
          setCurrentUser(user);
          await loadWorkspaceData(user);
          return;
        }
      } catch {
        // Offline demo mode
      }
      await loadWorkspaceData();
    };
    boot();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUserChange = (newUser) => {
    setCurrentUser(newUser);
    if (newUser.role === 'ROLE_ACCOUNTANT') setCurrentTab('treasurer');
    else if (isAdminOrChief(newUser.role)) setCurrentTab('admin-dashboard');
    else setCurrentTab('dashboard');
    loadWorkspaceData(newUser);
    notify(`Switched to ${newUser.fullName}.`, 'info');
  };

  const handleLocalUpdate = (patch) => {
    if (patch.members) {
      setMembers(patch.members);
      const updatedCurrent = patch.members.find((m) => m.id === currentUser?.id);
      if (updatedCurrent) {
        setCurrentUser(updatedCurrent);
        localStorage.setItem('ikimina_user', JSON.stringify(updatedCurrent));
      }
    }
    if (patch.contributions) setContributions(patch.contributions);
    if (patch.loans) setLoans(patch.loans);
    if (patch.repayments) setRepayments(patch.repayments);
    if (patch.policy) setPolicy(patch.policy);
    if (patch.auditLogs) setAuditLogs(patch.auditLogs);
  };

  const handleSavePolicy = async (policyForm) => {
    try {
      const res = await adminAPI.updatePolicy(policyForm);
      setPolicy(res.data || policyForm);
      await loadWorkspaceData();
      notify('Cooperative policy updated and recorded in audit trail.', 'success');
    } catch {
      setPolicy(policyForm);
      notify('Cooperative policy saved (local session).', 'success');
    }
  };

  // Push local simulated notification when backend is offline
  const sendLocalTestNotification = () => {
    const item = {
      id: `local-${Date.now()}`,
      title: 'Notification Channel Test',
      message: `Live alert ready for ${currentUser?.email} and WhatsApp ${currentUser?.whatsappNumber || currentUser?.phoneNumber || '—'}.`,
      category: 'SYSTEM',
      date: new Date().toISOString(),
      read: false,
      actionTab: 'notifications',
      actionLabel: 'View',
    };
    setLiveNotifications((prev) => [item, ...prev]);
    notify(item.message, 'success');
  };

  // Combined notifications (real-time WebSocket + derived operational + announcements)
  const notifications = useMemo(() => {
    const role = currentUser?.role || 'ROLE_MEMBER';
    const items = [...liveNotifications];

    if (isStaffRole(role)) {
      contributions
        .filter((c) => c.status === 'PENDING')
        .forEach((c) => {
          items.push({
            id: `pending-c-${c.id}`,
            title: `Pending Deposit: ${formatRwf(c.amount)}`,
            message: `${c.user?.fullName || 'Member'} submitted a ${c.type === 'SOCIAL_FUND' ? 'social fund' : 'share'} deposit (Ref: ${c.transactionReference}).`,
            category: 'APPROVAL',
            date: c.contributionDate,
            read: readNotifIds.includes(`pending-c-${c.id}`),
            actionTab: role === 'ROLE_ACCOUNTANT' ? 'manage-shares' : 'report',
            actionLabel: 'Review',
          });
        });

      loans
        .filter((l) => l.status === 'APPLIED' || l.status === 'UNDER_REVIEW')
        .forEach((l) => {
          items.push({
            id: `pending-l-${l.id}`,
            title: `Credit Request: ${formatRwf(l.principalAmount)}`,
            message: `${l.user?.fullName || 'Member'} requested credit for "${l.purpose}".`,
            category: 'CREDIT',
            date: l.appliedDate,
            read: readNotifIds.includes(`pending-l-${l.id}`),
            actionTab: role === 'ROLE_ACCOUNTANT' ? 'credit-approvals' : 'report',
            actionLabel: 'Open Queue',
          });
        });
    } else {
      loans
        .filter((l) => l.user?.email === currentUser?.email || l.user?.id === currentUser?.id)
        .slice(0, 3)
        .forEach((l) => {
          items.push({
            id: `my-l-${l.id}-${l.status}`,
            title: `Loan LOAN-${l.id} status: ${l.status.replace('_', ' ')}`,
            message: `${formatRwf(l.principalAmount)} credit request — ${l.purpose}.`,
            category: 'CREDIT',
            date: l.reviewedDate || l.appliedDate,
            read: readNotifIds.includes(`my-l-${l.id}-${l.status}`),
            actionTab: 'loans',
            actionLabel: 'View Loan',
          });
        });
    }

    DEFAULT_NOTIFICATIONS.filter((n) => n.roles.includes(role)).forEach((n) => {
      items.push({
        ...n,
        read: n.read || readNotifIds.includes(n.id),
      });
    });

    return items
      .map((n) => ({ ...n, read: n.read || readNotifIds.includes(n.id) }))
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [currentUser, liveNotifications, contributions, loans, readNotifIds]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const pendingCounts = useMemo(
    () => ({
      contributions: contributions.filter((c) => c.status === 'PENDING').length,
      loans: loans.filter((l) => l.status === 'APPLIED' || l.status === 'UNDER_REVIEW').length,
    }),
    [contributions, loans]
  );

  const userRole = currentUser?.role || 'ROLE_MEMBER';

  return (
    <div className="app-shell">
      <Sidebar
        currentUser={currentUser}
        currentTab={currentTab}
        onTabChange={setCurrentTab}
        isOpen={isMobileSidebarOpen}
        isDesktopCollapsed={isDesktopCollapsed}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        pendingCounts={pendingCounts}
        sidebarWidth={sidebarWidth}
        onResizeWidth={setSidebarWidth}
        theme={theme}
        themeMode={themeMode}
        onSetThemeMode={handleSetThemeMode}
        onOpenChat={() => setChatOpenSignal((value) => value + 1)}
        onLogout={handleLogout}
      />

      <div className="main-area">
        <Header
          currentUser={currentUser}
          onUserChange={handleUserChange}
          currentTab={currentTab}
          onTabChange={setCurrentTab}
          onToggleSidebar={() => {
            if (window.innerWidth <= 820) {
              setIsMobileSidebarOpen((prev) => !prev);
            } else {
              setIsDesktopCollapsed((prev) => !prev);
            }
          }}
          unreadNotificationsCount={unreadCount}
          theme={theme}
          onToggleTheme={() => handleSetThemeMode(theme === 'dark' ? 'light' : 'dark')}
          wsConnected={wsConnected}
          availableUsers={members}
        />

        <main className="content-area">
          {currentTab === 'notifications' ? (
            <NotificationsView
              notifications={notifications}
              onMarkRead={(id) =>
                setReadNotifIds((prev) => (prev.includes(id) ? prev : [...prev, id]))
              }
              onMarkAllRead={() =>
                setReadNotifIds(notifications.map((n) => n.id))
              }
              onNavigate={setCurrentTab}
            />
          ) : currentTab === 'settings' || currentTab === 'policy' ? (
            <SettingsView
              currentUser={currentUser}
              onUserUpdate={(updated) => {
                setCurrentUser(updated);
                localStorage.setItem('ikimina_user', JSON.stringify(updated));
                setMembers((prev) => prev.map((m) => (m.id === updated.id ? { ...m, ...updated } : m)));
              }}
              theme={theme}
        onToggleTheme={() => handleSetThemeMode(theme === 'dark' ? 'light' : 'dark')}
              wsConnected={wsConnected}
              onSendLocalTestNotification={sendLocalTestNotification}
              policy={policy}
              onSavePolicy={handleSavePolicy}
              onNotify={notify}
            />
          ) : userRole === 'ROLE_MEMBER' ? (
            <MemberRoleView
              currentTab={currentTab}
              onTabChange={setCurrentTab}
              currentUser={currentUser}
              contributions={contributions}
              loans={loans}
              repayments={repayments}
              policy={policy}
              onRefresh={loadWorkspaceData}
              onLocalAddContribution={(item) => setContributions((prev) => [item, ...prev])}
              onLocalAddLoan={(item) => setLoans((prev) => [item, ...prev])}
              onLocalRepayment={(loanId, amount, ref, method = 'MTN_MOMO') => {
                setLoans((prev) =>
                  prev.map((l) => {
                    if (l.id !== loanId) return l;
                    const newRepaid = (Number(l.amountRepaid) || 0) + amount;
                    const total = Number(l.totalRepayable) || Number(l.principalAmount) * 1.05;
                    return { ...l, amountRepaid: newRepaid, status: newRepaid >= total ? 'REPAID' : l.status };
                  })
                );
                setRepayments((prev) => [
                  {
                    id: Date.now(),
                    loan: loans.find((l) => l.id === loanId),
                    user: currentUser,
                    amountPaid: amount,
                    paymentMethod: method,
                    transactionReference: ref,
                    repaymentDate: new Date().toISOString(),
                  },
                  ...prev,
                ]);
              }}
              onNotify={notify}
            />
          ) : userRole === 'ROLE_ACCOUNTANT' ? (
            <AccountantRoleView
              currentUser={currentUser}
              currentTab={currentTab}
              onTabChange={setCurrentTab}
              members={members}
              contributions={contributions}
              loans={loans}
              repayments={repayments}
              policy={policy}
              onRefresh={loadWorkspaceData}
              onLocalUpdate={handleLocalUpdate}
              onNotify={notify}
            />
          ) : (
            <AdminRoleView
              currentTab={currentTab}
              onTabChange={setCurrentTab}
              members={members}
              contributions={contributions}
              loans={loans}
              repayments={repayments}
              auditLogs={auditLogs}
              policy={policy}
              theme={theme}
              onToggleTheme={() => handleSetThemeMode(theme === 'dark' ? 'light' : 'dark')}
              onRefresh={loadWorkspaceData}
              onLocalUpdate={handleLocalUpdate}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      <AIChatAssistant
        currentUser={currentUser}
        members={members}
        contributions={contributions}
        loans={loans}
        repayments={repayments}
        policy={policy}
        openSignal={chatOpenSignal}
      />

      {toasts.length > 0 && (
        <div className="toast-container" role="status" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`toast ${t.kind}`}>
              {t.kind === 'success' && <CheckCircle2 size={16} className="text-success" />}
              {t.kind === 'error' && <AlertCircle size={16} className="text-danger" />}
              {t.kind === 'info' && <Info size={16} className="text-muted" />}
              <span style={{ flex: 1 }}>{t.message}</span>
              <button
                type="button"
                onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                <X size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
