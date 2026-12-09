import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, CalendarDays, CheckCheck, Loader2, MessageCircle, ShieldAlert, Users, X } from 'lucide-react';
import {
  fetchNotifications,
  fetchUnreadNotificationCount,
  markNotificationsRead,
  type CircleNotification,
  type CircleNotificationType,
} from '../lib/api/index.ts';

interface CircleNotificationBellProps {
  /** Opens the notification's destination (Community tab, a circle and its tab). */
  onOpen: (notification: CircleNotification) => void;
}

const POLL_MS = 60_000;

const timeAgo = (iso: string) => {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

const ICON: Record<CircleNotificationType, React.ReactNode> = {
  join_approved: <Users className="w-4 h-4 text-emerald-600" />,
  join_declined: <Users className="w-4 h-4 text-[var(--text-muted)]" />,
  new_posts: <MessageCircle className="w-4 h-4 text-[var(--accent-teal)]" />,
  post_comment: <MessageCircle className="w-4 h-4 text-[var(--accent-teal)]" />,
  thread_reply: <MessageCircle className="w-4 h-4 text-[var(--accent-teal)]" />,
  post_removed: <ShieldAlert className="w-4 h-4 text-rose-600" />,
  new_meetup: <CalendarDays className="w-4 h-4 text-[var(--accent-amber)]" />,
  meetup_updated: <CalendarDays className="w-4 h-4 text-[var(--accent-amber)]" />,
  meetup_cancelled: <CalendarDays className="w-4 h-4 text-rose-600" />,
  waitlist_promoted: <CalendarDays className="w-4 h-4 text-emerald-600" />,
  meetup_reminder: <CalendarDays className="w-4 h-4 text-[var(--accent-amber)]" />,
  new_circle_nearby: <Users className="w-4 h-4 text-[var(--accent-teal)]" />,
};

/**
 * Parent dashboard › bell: circle notifications (join decisions, new posts and replies, meetups,
 * reminders). Polls the unread count every minute. Hidden until notifications are set up on the server.
 */
export const CircleNotificationBell: React.FC<CircleNotificationBellProps> = ({ onOpen }) => {
  const [available, setAvailable] = useState(true);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<CircleNotification[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  const refreshCount = useCallback(async () => {
    const res = await fetchUnreadNotificationCount();
    if (res.status === 503) return setAvailable(false);
    if (res.data) {
      setAvailable(true);
      setUnread(res.data.unreadCount);
    }
  }, []);

  useEffect(() => {
    void refreshCount();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void refreshCount();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [refreshCount]);

  const loadPage = async (before?: string) => {
    setLoading(true);
    const res = await fetchNotifications(before);
    setLoading(false);
    if (res.error || !res.data) return setError(res.error || 'Could not load notifications.');
    setError('');
    setUnread(res.data.unreadCount);
    setItems((prev) => (before ? [...prev, ...res.data!.items] : res.data!.items));
    setNextCursor(res.data.nextCursor);
  };

  useEffect(() => {
    if (!open) return;
    void loadPage();
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const select = async (n: CircleNotification) => {
    setOpen(false);
    if (!n.read) {
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      setUnread((u) => Math.max(0, u - 1));
      void markNotificationsRead({ ids: [n.id] }).then((res) => res.data && setUnread(res.data.unreadCount));
    }
    onOpen(n);
  };

  const markAll = async () => {
    const res = await markNotificationsRead({ all: true });
    if (res.error) return setError(res.error);
    setItems((prev) => prev.map((x) => ({ ...x, read: true })));
    setUnread(0);
  };

  if (!available) return null;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
        className="gs-btn-outline relative min-h-[42px] min-w-[42px] px-3 rounded-xl inline-flex items-center justify-center"
      >
        <Bell className="w-4 h-4 text-[var(--accent-teal)]" aria-hidden="true" />
        {unread > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold inline-flex items-center justify-center">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 z-40 mt-2 w-[min(92vw,24rem)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[var(--border-subtle)]">
            <p className="font-display font-bold text-[var(--text-main)]">Notifications</p>
            <div className="flex items-center gap-1">
              {unread > 0 && (
                <button
                  type="button"
                  onClick={() => void markAll()}
                  className="text-xs font-semibold text-[var(--accent-teal)] hover:underline inline-flex items-center gap-1 px-1.5"
                >
                  <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" /> Mark all read
                </button>
              )}
              <button type="button" onClick={() => setOpen(false)} aria-label="Close notifications" className="p-1 rounded-lg hover:bg-[var(--bg-canvas)]">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="max-h-[26rem] overflow-y-auto">
            {error && (
              <p role="alert" className="m-3 text-xs rounded-lg bg-rose-50 border border-rose-200 text-rose-800 px-3 py-2">
                {error}
              </p>
            )}
            {loading && items.length === 0 ? (
              <p className="p-4 text-sm text-[var(--text-muted)] inline-flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Loading…
              </p>
            ) : items.length === 0 ? (
              <p className="p-6 text-sm text-center text-[var(--text-muted)]">You’re all caught up.</p>
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)]">
                {items.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => void select(n)}
                      className={`w-full text-left px-4 py-3 flex gap-3 hover:bg-[var(--bg-canvas)] ${n.read ? '' : 'bg-[var(--accent-teal-soft)]/40'}`}
                    >
                      <span className="mt-0.5 shrink-0" aria-hidden="true">
                        {ICON[n.type]}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block text-sm text-[var(--text-main)] ${n.read ? '' : 'font-semibold'}`}>{n.title}</span>
                        {n.body && <span className="block text-xs text-[var(--text-muted)] mt-0.5 line-clamp-2">{n.body}</span>}
                        <span className="block text-[11px] font-mono text-[var(--text-muted)] mt-1">
                          {timeAgo(n.createdAt)}
                          {n.circleName ? ` · ${n.circleName}` : ''}
                        </span>
                      </span>
                      {!n.read && <span className="mt-1.5 w-2 h-2 rounded-full bg-[var(--accent-teal)] shrink-0" aria-label="Unread" />}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {nextCursor && (
              <button
                type="button"
                disabled={loading}
                onClick={() => void loadPage(nextCursor)}
                className="w-full py-2.5 text-xs font-semibold text-[var(--accent-teal)] hover:bg-[var(--bg-canvas)] disabled:opacity-60"
              >
                {loading ? 'Loading…' : 'Show older'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
