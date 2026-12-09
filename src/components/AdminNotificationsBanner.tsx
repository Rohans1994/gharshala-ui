import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  ChevronDown,
  ChevronUp,
  Info,
  Megaphone,
} from 'lucide-react';
import {
  RecipientNotificationRecord,
  fetchNotificationsForRecipient,
  markAdminNotificationRead,
} from '../lib/api/index.ts';

interface AdminNotificationsBannerProps {
  role: 'parent' | 'tutor' | 'activity_provider';
  entityId: string;
  secondaryId?: string;
}

function formatNotifTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const AdminNotificationsBanner: React.FC<AdminNotificationsBannerProps> = ({
  role,
  entityId,
  secondaryId,
}) => {
  const [notifications, setNotifications] = useState<RecipientNotificationRecord[]>([]);
  const [expanded, setExpanded] = useState(true);
  const [markingId, setMarkingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!entityId) return;
    fetchNotificationsForRecipient(role, entityId, secondaryId).then((items) => {
      if (!active) return;
      setNotifications(items);
    });
    return () => {
      active = false;
    };
  }, [role, entityId, secondaryId]);

  if (notifications.length === 0) {
    return null;
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleMarkRead = async (notifId: string) => {
    setMarkingId(notifId);
    await markAdminNotificationRead(notifId, role, entityId);
    setNotifications((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, isRead: true } : n))
    );
    setMarkingId(null);
  };

  return (
    <section
      aria-label="GharShalaHub Admin Notifications"
      className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-canvas)]/60 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-[var(--text-main)] truncate">
              Announcements &amp; Messages from GharShalaHub Admin
            </p>
            <p className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
              {unreadCount > 0
                ? `${unreadCount} unread · ${notifications.length} total`
                : `${notifications.length} notification${notifications.length === 1 ? '' : 's'} · All caught up`}
            </p>
          </div>
        </div>
        <span className="text-[var(--text-muted)] shrink-0">
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {expanded && (
        <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
          {notifications.map((item) => {
            const isUrgent = item.priority === 'urgent';
            const isImportant = item.priority === 'important';
            return (
              <div
                key={item.id}
                className={`px-5 py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                  !item.isRead ? 'bg-[var(--bg-canvas)]/55' : ''
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                    {isUrgent ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-rose-700">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Urgent</span>
                      </span>
                    ) : isImportant ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                        <Megaphone className="w-3.5 h-3.5" />
                        <span>Important</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent-teal)]">
                        <Info className="w-3.5 h-3.5" />
                        <span>Notice</span>
                      </span>
                    )}
                    <span className="text-[var(--text-muted)]">·</span>
                    <span className="text-[var(--text-muted)]">
                      {item.targetScope === 'specific' ? 'For you' : 'For everyone'}
                    </span>
                    <span className="text-[var(--text-muted)]">·</span>
                    <span className="text-[var(--text-muted)] tabular-nums">
                      {formatNotifTimestamp(item.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[var(--text-main)]">
                    {item.title}
                  </p>
                  <p className="text-xs sm:text-sm text-[var(--text-muted)] whitespace-pre-line leading-relaxed">
                    {item.message}
                  </p>
                </div>

                <div className="shrink-0 flex items-center">
                  {item.isRead ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--text-muted)]">
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Read</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={markingId === item.id}
                      onClick={() => handleMarkRead(item.id)}
                      className="min-h-[34px] px-3 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent-teal)] hover:text-[var(--accent-teal)] cursor-pointer disabled:opacity-50"
                    >
                      Mark as read
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
