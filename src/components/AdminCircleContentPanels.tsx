import React, { useCallback, useEffect, useState } from 'react';
import { CalendarDays, EyeOff, Flag, Loader2, Pin, RotateCcw, XCircle } from 'lucide-react';
import {
  HOST_ACTION_LABELS,
  adminModerateCircleComment,
  adminModerateCirclePost,
  adminSetMeetupStatus,
  fetchAdminCircleMeetups,
  fetchAdminCirclePosts,
  fetchHostActivity,
  type AdminCircleMeetup,
  type AdminCirclePost,
  type AdminSession,
  type HostActivityEntry,
} from '../lib/api/index.ts';

const fmt = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

const STATUS_CHIP: Record<string, string> = {
  visible: 'bg-emerald-50 border-emerald-200 text-emerald-700',
  held: 'bg-amber-50 border-amber-200 text-amber-800',
  removed: 'bg-rose-50 border-rose-200 text-rose-700',
  deleted: 'bg-slate-100 border-slate-200 text-slate-700',
};
const STATUS_LABEL: Record<string, string> = { visible: 'Visible', held: 'Hidden for review', removed: 'Removed', deleted: 'Deleted by author' };

const Chip: React.FC<{ status: string }> = ({ status }) => (
  <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${STATUS_CHIP[status]}`}>{STATUS_LABEL[status]}</span>
);

const ReportsChip: React.FC<{ n: number }> = ({ n }) =>
  n > 0 ? (
    <span className="inline-flex items-center gap-0.5 text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-600 text-white">
      <Flag className="w-3 h-3" /> {n} open {n === 1 ? 'report' : 'reports'}
    </span>
  ) : null;

const btn = 'h-7 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-60';
const panel = 'rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 space-y-3';
const ErrorLine: React.FC<{ text: string }> = ({ text }) =>
  text ? (
    <p role="alert" className="text-xs rounded-lg bg-rose-50 border border-rose-200 text-rose-800 px-3 py-2">
      {text}
    </p>
  ) : null;

// ---------------------------------------------------------------------------------------------
// Posts
// ---------------------------------------------------------------------------------------------

/** Admin › circle › Posts: every post with its comments; remove or restore. Authors are notified on removal. */
export const AdminCirclePostsPanel: React.FC<{ session: AdminSession; circleId: string }> = ({ session, circleId }) => {
  const [posts, setPosts] = useState<AdminCirclePost[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(
    async (before?: string) => {
      setLoading(true);
      const res = await fetchAdminCirclePosts(session, circleId, before);
      setLoading(false);
      if (res.error || !res.data) return setError(res.error || 'Could not load posts.');
      setError('');
      setPosts((prev) => (before ? [...prev, ...res.data!.posts] : res.data!.posts));
      setCursor(res.data.nextCursor);
    },
    [session, circleId]
  );
  useEffect(() => {
    void load();
  }, [load]);

  const replace = (p: AdminCirclePost) => setPosts((prev) => prev.map((x) => (x.id === p.id ? p : x)));
  const run = async (key: string, fn: () => Promise<{ data?: AdminCirclePost; error?: string }>) => {
    setBusy(key);
    setError('');
    const res = await fn();
    setBusy(null);
    if (res.error || !res.data) return setError(res.error || 'Could not update.');
    replace(res.data);
  };

  return (
    <div className={panel}>
      <ErrorLine text={error} />
      {loading && posts.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)] inline-flex items-center gap-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading posts…
        </p>
      ) : posts.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)]">No posts in this circle yet.</p>
      ) : (
        <ul className="space-y-2">
          {posts.map((p) => {
            const status = p.deleted ? 'deleted' : p.status;
            return (
              <li key={p.id} className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3 space-y-2">
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <strong className="text-[var(--text-main)]">{p.author.name}</strong>
                  <span className="font-mono text-[var(--text-muted)]">
                    {p.author.email ? `${p.author.email} · ` : ''}
                    {fmt(p.createdAt)}
                    {p.editedAt ? ' · edited' : ''}
                  </span>
                  <Chip status={status} />
                  {p.pinned && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800">
                      <Pin className="w-3 h-3" /> Pinned
                    </span>
                  )}
                  <ReportsChip n={p.openReports} />
                </div>
                <p className="text-sm text-[var(--text-main)] whitespace-pre-wrap break-words">{p.body}</p>
                {p.photoUrl && <img src={p.photoUrl} alt="Post photo" className="max-h-48 rounded-lg border border-[var(--border-subtle)] object-contain" />}
                {p.moderatedBy && p.status !== 'visible' && (
                  <p className="text-[11px] font-mono text-[var(--text-muted)]">
                    {p.status === 'held' ? 'Held' : 'Removed'} by {p.moderatedBy}
                    {p.moderationReason ? ` · “${p.moderationReason}”` : ''}
                  </p>
                )}
                {!p.deleted && (
                  <div className="flex gap-1.5">
                    {p.status !== 'removed' ? (
                      <button
                        type="button"
                        disabled={busy === p.id}
                        onClick={() => void run(p.id, () => adminModerateCirclePost(session, circleId, p.id, 'remove'))}
                        className={`${btn} border border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100`}
                      >
                        {busy === p.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <EyeOff className="w-3 h-3" />} Remove post
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy === p.id}
                        onClick={() => void run(p.id, () => adminModerateCirclePost(session, circleId, p.id, 'restore'))}
                        className={`${btn} border border-[var(--border-subtle)] bg-[var(--bg-canvas)]`}
                      >
                        <RotateCcw className="w-3 h-3" /> Restore post
                      </button>
                    )}
                  </div>
                )}
                {p.comments.length > 0 && (
                  <ul className="pl-3 border-l-2 border-[var(--border-subtle)] space-y-1.5">
                    {p.comments.map((c) => {
                      const cs = c.deleted ? 'deleted' : c.status;
                      const key = `${p.id}:${c.id}`;
                      return (
                        <li key={c.id} className="text-xs space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <strong className="text-[var(--text-main)]">{c.author.name}</strong>
                            <span className="font-mono text-[var(--text-muted)]">{fmt(c.createdAt)}</span>
                            {cs !== 'visible' && <Chip status={cs} />}
                            <ReportsChip n={c.openReports} />
                          </div>
                          <p className="text-[var(--text-main)] whitespace-pre-wrap break-words">{c.body}</p>
                          {!c.deleted && (
                            <button
                              type="button"
                              disabled={busy === key}
                              onClick={() =>
                                void run(key, () =>
                                  adminModerateCircleComment(session, circleId, p.id, c.id, c.status === 'removed' ? 'restore' : 'remove')
                                )
                              }
                              className={`${btn} ${
                                c.status === 'removed'
                                  ? 'border border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
                                  : 'border border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
                              }`}
                            >
                              {c.status === 'removed' ? 'Restore comment' : 'Remove comment'}
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {cursor && (
        <button type="button" disabled={loading} onClick={() => void load(cursor)} className={`${btn} border border-[var(--border-subtle)] bg-[var(--bg-surface)]`}>
          {loading ? 'Loading…' : 'Load older posts'}
        </button>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
// Meetups
// ---------------------------------------------------------------------------------------------

/** Admin › circle › Meetups: every meetup (upcoming, past, cancelled); cancel or reinstate. Families are notified. */
export const AdminCircleMeetupsPanel: React.FC<{ session: AdminSession; circleId: string }> = ({ session, circleId }) => {
  const [meetups, setMeetups] = useState<AdminCircleMeetup[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchAdminCircleMeetups(session, circleId).then((res) => {
      if (!active) return;
      if (res.error || !res.data) setError(res.error || 'Could not load meetups.');
      else setMeetups(res.data.meetups);
    });
    return () => {
      active = false;
    };
  }, [session, circleId]);

  const act = async (m: AdminCircleMeetup, action: 'cancel' | 'reinstate') => {
    setBusy(m.id);
    setError('');
    const res = await adminSetMeetupStatus(session, circleId, m.id, action, action === 'cancel' ? reason.trim() || undefined : undefined);
    setBusy(null);
    setConfirmId(null);
    setReason('');
    if (res.error || !res.data) return setError(res.error || 'Could not update the meetup.');
    setMeetups((prev) => (prev ?? []).map((x) => (x.id === m.id ? res.data! : x)));
  };

  if (!meetups) {
    return (
      <div className={panel}>
        <ErrorLine text={error} />
        {!error && (
          <p className="text-xs text-[var(--text-muted)] inline-flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading meetups…
          </p>
        )}
      </div>
    );
  }

  return (
    <div className={panel}>
      <ErrorLine text={error} />
      {meetups.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)]">No meetups in this circle yet.</p>
      ) : (
        <ul className="space-y-2">
          {meetups.map((m) => {
            const ended = new Date(m.endsAt).getTime() < Date.now();
            return (
              <li key={m.id} className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <strong className={`text-sm text-[var(--text-main)] ${m.status === 'cancelled' ? 'line-through' : ''}`}>{m.title}</strong>
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                      m.status === 'cancelled' ? STATUS_CHIP.removed : ended ? STATUS_CHIP.deleted : STATUS_CHIP.visible
                    }`}
                  >
                    {m.status === 'cancelled' ? 'Cancelled' : ended ? 'Ended' : 'Upcoming'}
                  </span>
                  <ReportsChip n={m.openReports} />
                </div>
                <p className="text-xs text-[var(--text-main)] inline-flex items-center gap-1">
                  <CalendarDays className="w-3.5 h-3.5 text-[var(--accent-teal)]" /> {fmt(m.startsAt)} · {m.venueName}, {m.venueArea}
                  {m.venueAddress ? ` (${m.venueAddress})` : ''}
                </p>
                <p className="text-[11px] font-mono text-[var(--text-muted)]">
                  Organiser {m.organiser.name}
                  {m.organiser.email ? ` · ${m.organiser.email}` : ''} · {m.goingFamilies}/{m.maxFamilies} families · {m.goingChildren} children
                  {m.waitlistCount ? ` · ${m.waitlistCount} waitlisted` : ''}
                </p>
                {m.status === 'cancelled' && (
                  <p className="text-[11px] text-rose-700">
                    Cancelled{m.cancelledBy ? ` by ${m.cancelledBy}` : ''}
                    {m.cancelledReason ? `: ${m.cancelledReason}` : ''}
                  </p>
                )}
                {!ended &&
                  (confirmId === m.id ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        maxLength={300}
                        placeholder="Reason shown to families (optional)"
                        aria-label="Reason for cancelling"
                        className="gs-input h-7 rounded-lg px-2 text-xs flex-1 min-w-[12rem]"
                      />
                      <button type="button" disabled={busy === m.id} onClick={() => void act(m, 'cancel')} className={`${btn} bg-rose-600 text-white hover:bg-rose-700`}>
                        {busy === m.id && <Loader2 className="w-3 h-3 animate-spin" />} Confirm cancel
                      </button>
                      <button type="button" onClick={() => setConfirmId(null)} className={`${btn} border border-[var(--border-subtle)]`}>
                        Keep
                      </button>
                    </div>
                  ) : m.status === 'cancelled' ? (
                    <button type="button" disabled={busy === m.id} onClick={() => void act(m, 'reinstate')} className={`${btn} border border-[var(--border-subtle)] bg-[var(--bg-canvas)]`}>
                      <RotateCcw className="w-3 h-3" /> Reinstate meetup
                    </button>
                  ) : (
                    <button type="button" onClick={() => setConfirmId(m.id)} className={`${btn} border border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100`}>
                      <XCircle className="w-3 h-3" /> Cancel meetup
                    </button>
                  ))}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
// Host activity
// ---------------------------------------------------------------------------------------------

/** Admin › circle › Host activity: what the circle's hosts did, newest first. */
export const AdminHostActivityPanel: React.FC<{ session: AdminSession; circleId: string }> = ({ session, circleId }) => {
  const [items, setItems] = useState<HostActivityEntry[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(
    async (before?: string) => {
      setLoading(true);
      const res = await fetchHostActivity(session, circleId, before);
      setLoading(false);
      if (res.error || !res.data) return setError(res.error || 'Could not load host activity.');
      setError('');
      setItems((prev) => (before ? [...prev, ...res.data!.items] : res.data!.items));
      setCursor(res.data.nextCursor);
    },
    [session, circleId]
  );
  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className={panel}>
      <ErrorLine text={error} />
      {loading && items.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)] inline-flex items-center gap-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading activity…
        </p>
      ) : items.length === 0 ? (
        !error && <p className="text-xs text-[var(--text-muted)]">No host activity yet.</p>
      ) : (
        <ol className="space-y-1.5">
          {items.map((a) => (
            <li key={a.id} className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2 text-xs">
              <p className="text-[var(--text-main)]">
                <strong>{a.hostName}</strong> · {HOST_ACTION_LABELS[a.action] ?? a.action}
              </p>
              {a.summary && <p className="text-[var(--text-muted)] break-words">{a.summary}</p>}
              <p className="font-mono text-[10px] text-[var(--text-muted)]">
                {fmt(a.createdAt)}
                {a.hostEmail ? ` · ${a.hostEmail}` : ''}
              </p>
            </li>
          ))}
        </ol>
      )}
      {cursor && (
        <button type="button" disabled={loading} onClick={() => void load(cursor)} className={`${btn} border border-[var(--border-subtle)] bg-[var(--bg-surface)]`}>
          {loading ? 'Loading…' : 'Show older'}
        </button>
      )}
    </div>
  );
};
