import React, { useState, useMemo } from 'react';
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileText,
  Landmark,
  Shield,
} from 'lucide-react';
import { formatDateTime } from '../utils/cooperative';

export default function NotificationsView({
  notifications,
  onMarkRead,
  onMarkAllRead,
  onNavigate,
}) {
  const [filter, setFilter] = useState('ALL');

  const filtered = useMemo(() => {
    if (filter === 'UNREAD') return notifications.filter((n) => !n.read);
    if (filter === 'ACTION') return notifications.filter((n) => n.actionTab);
    return notifications;
  }, [notifications, filter]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const renderIcon = (category) => {
    switch (category) {
      case 'APPROVAL':
        return (
          <div className="notif-icon-wrap" style={{ background: 'var(--warning-bg)', color: 'var(--warning-text)' }}>
            <Clock size={16} />
          </div>
        );
      case 'CREDIT':
        return (
          <div className="notif-icon-wrap" style={{ background: 'var(--info-bg)', color: 'var(--info-text)' }}>
            <FileText size={16} />
          </div>
        );
      case 'TREASURY':
        return (
          <div className="notif-icon-wrap" style={{ background: 'var(--success-bg)', color: 'var(--success-text)' }}>
            <Landmark size={16} />
          </div>
        );
      case 'SECURITY':
      case 'FLAGGED':
        return (
          <div className="notif-icon-wrap" style={{ background: 'var(--danger-bg)', color: 'var(--danger-text)' }}>
            <AlertTriangle size={16} />
          </div>
        );
      case 'POLICY':
        return (
          <div className="notif-icon-wrap" style={{ background: 'var(--neutral-bg)', color: 'var(--text-secondary)' }}>
            <Shield size={16} />
          </div>
        );
      default:
        return (
          <div className="notif-icon-wrap" style={{ background: 'var(--brand-soft)', color: 'var(--brand-soft-text)' }}>
            <Bell size={16} />
          </div>
        );
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Notifications</h1>
          <p className="page-subtitle">
            Cooperative announcements, pending approvals, and account activity alerts.
          </p>
        </div>

        <div className="page-actions">
          <div className="segmented">
            <button
              className={`segmented-btn ${filter === 'ALL' ? 'active' : ''}`}
              onClick={() => setFilter('ALL')}
            >
              All ({notifications.length})
            </button>
            <button
              className={`segmented-btn ${filter === 'UNREAD' ? 'active' : ''}`}
              onClick={() => setFilter('UNREAD')}
            >
              Unread ({unreadCount})
            </button>
            <button
              className={`segmented-btn ${filter === 'ACTION' ? 'active' : ''}`}
              onClick={() => setFilter('ACTION')}
            >
              Action Required
            </button>
          </div>

          <button
            className="btn btn-secondary"
            onClick={onMarkAllRead}
            disabled={unreadCount === 0}
          >
            <CheckCheck size={15} />
            <span>Mark all read</span>
          </button>
        </div>
      </div>

      <div className="card card-flush">
        {filtered.length === 0 ? (
          <div className="empty-state">
            <CheckCircle2 size={28} />
            <div className="empty-state-title">You are all caught up</div>
            <div>No notifications match the selected filter.</div>
          </div>
        ) : (
          filtered.map((n) => (
            <div key={n.id} className={`notif-row ${n.read ? '' : 'unread'}`}>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', flex: 1 }}>
                {renderIcon(n.category)}
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                      {n.title}
                    </span>
                    <span className="badge badge-neutral">{n.category}</span>
                    {!n.read && <span className="badge badge-info">New</span>}
                  </div>
                  <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: '3px' }}>
                    {n.message}
                  </p>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '6px' }}>
                    {formatDateTime(n.date)}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                {n.actionTab && (
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      onMarkRead(n.id);
                      onNavigate(n.actionTab);
                    }}
                  >
                    {n.actionLabel || 'Open'}
                  </button>
                )}
                {!n.read && (
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => onMarkRead(n.id)}
                  >
                    Mark read
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

