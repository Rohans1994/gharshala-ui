import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Check, EyeOff, Loader2, RefreshCw, RotateCcw, ShieldAlert, UserMinus } from 'lucide-react';
import {
  REPORT_REASON_LABELS,
  actOnCommunityReports,
  fetchCommunityReports,
  type AdminReportAction,
  type AdminReportTarget,
  type AdminSession,
  type ReportReason,
} from '../lib/api/index.ts';

interface AdminCommunityReportsProps {
  session: AdminSession;
  /** Reports the number of open report items (for the tab badge). */
  onOpenCount?: (count: number) => void;
}

const formatDateTime = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
    : '—';

const TARGET_LABEL = { post: 'Post', comment: 'Comment', member: 'Member', meetup: 'Meetup' } as const;
const CONTENT_STATUS: Record<string, { label: string; className: string }> = {
  visible: { label: 'Visible', className: 'bg-emerald-50 border-emerald-200 text-emerald-700' },
  held: { label: 'Hidden for review', className: 'bg-amber-50 border-amber-200 text-amber-800' },
  removed: { label: 'Removed / cancelled', className: 'bg-rose-50 border-rose-200 text-rose-700' },
};
const RESOLUTION_LABEL: Record<string, string> = {
  dismiss: 'Dismissed',
  remove_content: 'Content removed',
  restore_content: 'Content restored',
  remove_member: 'Member removed',
};

/**
 * Admin › Neighbourhood Circles › Reports: member reports about posts, comments and members, grouped
 * per item. Child-safety reports come first. Actions: dismiss (and release held content), remove the
 * content, restore it, or remove the member from the circle.
 */
export const AdminCommunityReports: React.FC<AdminCommunityReportsProps> = ({ session, onOpenCount }) => {
  const [status, setStatus] = useState<'open' | 'resolved'>('open');
  const [items, setItems] = useState<AdminReportTarget[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [confirm, setConfirm] = useState<{ key: string; action: AdminReportAction } | null>(null);
  const [banner, setBanner] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetchCommunityReports(session, status);
    setLoading(false);
    if (res.error || !res.data) {
      setError(res.error || 'Could not load reports.');
      return;
    }
    setError('');
    setItems(res.data);
    if (status === 'open') onOpenCount?.(res.data.length);
  }, [session, status, onOpenCount]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (item: AdminReportTarget, action: AdminReportAction) => {
    setBusyKey(item.key);
    setError('');
    const res = await actOnCommunityReports(session, {
      targetType: item.targetType,
      targetId: item.targetId,
      action,
      note: notes[item.key]?.trim() || undefined,
    });
    setBusyKey(null);
    setConfirm(null);
    if (res.error || !res.data) {
      setError(res.error || 'Could not update the reports.');
      return;
    }
    setItems(res.data);
    onOpenCount?.(res.data.length);
    setBanner(`${TARGET_LABEL[item.targetType]} report closed: ${RESOLUTION_LABEL[action]}.`);
  };

  const actionButton = (
    item: AdminReportTarget,
    action: AdminReportAction,
    label: string,
    icon: React.ReactNode,
    className: string,
    needsConfirm = false
  ) => (
    <button
      type="button"
      disabled={busyKey === item.key}
      onClick={() => (needsConfirm ? setConfirm({ key: item.key, action }) : void act(item, action))}
      className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-60 ${className}`}
    >
      {icon} {label}
    </button>
  );

  return (
    <section className="space-y-4" aria-label="Community reports">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5" role="tablist" aria-label="Report status">
          {(['open', 'resolved'] as const).map((s) => (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={status === s}
              onClick={() => setStatus(s)}
              className={`h-8 px-3 rounded-lg text-xs font-semibold border ${
                status === s
                  ? 'bg-[var(--accent-teal)] text-white border-transparent'
                  : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-main)]'
              }`}
            >
              {s === 'open' ? `Open${status === 'open' ? ` (${items.length})` : ''}` : 'Resolved'}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="h-8 px-3 rounded-lg text-xs font-semibold border border-[var(--border-subtle)] bg-[var(--bg-surface)] inline-flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {banner && (
        <p role="status" className="text-xs rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-2">
          {banner}
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs rounded-lg bg-rose-50 border border-rose-200 text-rose-800 px-3 py-2">
          {error}
        </p>
      )}

      {loading && items.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)] inline-flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading reports…
        </p>
      ) : items.length === 0 ? (
        <p className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 text-sm text-[var(--text-muted)]">
          {status === 'open' ? 'No open reports. All circles are calm.' : 'No resolved reports yet.'}
        </p>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => {
            const contentStatus = item.content ? CONTENT_STATUS[item.content.status] : null;
            return (
              <li
                key={item.key}
                className={`rounded-2xl bg-[var(--bg-surface)] border p-4 sm:p-5 space-y-3 ${
                  item.childSafety ? 'border-rose-300' : 'border-[var(--border-subtle)]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[var(--text-main)] inline-flex flex-wrap items-center gap-1.5">
                      {item.childSafety && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-600 text-white">
                          <ShieldAlert className="w-3 h-3" /> Child safety
                        </span>
                      )}
                      {TARGET_LABEL[item.targetType]} in {item.circle.name}
                      {contentStatus && (
                        <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${contentStatus.className}`}>
                          {item.content?.deleted ? 'Deleted by author' : contentStatus.label}
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] font-mono text-[var(--text-muted)]">
                      {item.reportCount} {item.reportCount === 1 ? 'report' : 'reports'} · latest {formatDateTime(item.latestAt)} ·{' '}
                      {(Object.entries(item.reasons) as [ReportReason, number][])
                        .map(([r, n]) => `${REPORT_REASON_LABELS[r]}${n > 1 ? ` ×${n}` : ''}`)
                        .join(', ')}
                    </p>
                  </div>
                </div>

                {item.content && (
                  <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-3 space-y-2">
                    {item.content.postBody && (
                      <p className="text-[11px] text-[var(--text-muted)] line-clamp-2">
                        <strong>On post:</strong> {item.content.postBody}
                      </p>
                    )}
                    <p className="text-sm text-[var(--text-main)] whitespace-pre-wrap break-words">{item.content.body}</p>
                    {item.content.photoUrl && (
                      <img
                        src={item.content.photoUrl}
                        alt="Reported photo"
                        className="max-h-56 rounded-lg object-contain border border-[var(--border-subtle)]"
                      />
                    )}
                    <p className="text-[11px] font-mono text-[var(--text-muted)]">Posted {formatDateTime(item.content.createdAt)}</p>
                  </div>
                )}

                {item.reportedParent && (
                  <p className="text-xs text-[var(--text-main)]">
                    <strong>Reported parent:</strong> {item.reportedParent.name}
                    <span className="font-mono text-[var(--text-muted)]">
                      {[item.reportedParent.email, item.reportedParent.phone].filter(Boolean).map((v) => ` · ${v}`).join('')}
                      {item.reportedParent.membershipStatus ? ` · membership ${item.reportedParent.membershipStatus}` : ''}
                    </span>
                  </p>
                )}

                <details className="text-xs">
                  <summary className="cursor-pointer font-semibold text-[var(--accent-teal)]">
                    Who reported ({item.reports.length})
                  </summary>
                  <ul className="mt-2 space-y-1.5">
                    {item.reports.map((r) => (
                      <li key={r.id} className="rounded-lg bg-[var(--bg-canvas)] px-3 py-2">
                        <p className="text-[var(--text-main)]">
                          <strong>{r.reporterName}</strong>
                          <span className="font-mono text-[var(--text-muted)]">
                            {r.reporterEmail ? ` · ${r.reporterEmail}` : ''} · {formatDateTime(r.createdAt)}
                          </span>
                        </p>
                        <p className="text-[var(--text-muted)]">
                          {REPORT_REASON_LABELS[r.reason]}
                          {r.details ? `: “${r.details}”` : ''}
                        </p>
                        {r.status !== 'open' && (
                          <p className="text-[var(--text-muted)] font-mono">
                            {RESOLUTION_LABEL[r.resolution ?? ''] ?? r.status} by {r.resolvedBy ?? '—'} · {formatDateTime(r.resolvedAt)}
                            {r.resolutionNote ? ` · “${r.resolutionNote}”` : ''}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                </details>

                {item.open && (
                  <div className="space-y-2">
                    <input
                      value={notes[item.key] ?? ''}
                      onChange={(e) => setNotes((n) => ({ ...n, [item.key]: e.target.value }))}
                      maxLength={500}
                      placeholder="Note for the record (optional)"
                      aria-label="Moderation note"
                      className="gs-input w-full h-9 rounded-lg px-3 text-xs"
                    />
                    {confirm?.key === item.key ? (
                      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2">
                        <AlertTriangle className="w-4 h-4 text-rose-700" />
                        <span className="text-xs text-rose-900">
                          {confirm.action === 'remove_member'
                            ? `Remove ${item.reportedParent?.name ?? 'this parent'} from ${item.circle.name}${
                                item.targetType !== 'member' ? ' and remove the content' : ''
                              }?`
                            : item.targetType === 'meetup'
                              ? 'Cancel this meetup for everyone?'
                              : 'Remove this content from the circle?'}
                        </span>
                        <button
                          type="button"
                          disabled={busyKey === item.key}
                          onClick={() => void act(item, confirm.action)}
                          className="h-8 px-3 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 inline-flex items-center gap-1 disabled:opacity-60"
                        >
                          {busyKey === item.key && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirm(null)}
                          className="h-8 px-3 rounded-lg text-xs font-semibold border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {actionButton(
                          item,
                          'dismiss',
                          item.content?.status === 'held' ? 'Dismiss and show again' : 'Dismiss',
                          <Check className="w-3.5 h-3.5" />,
                          'border border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
                        )}
                        {item.targetType !== 'member' &&
                          item.content &&
                          item.content.status !== 'removed' &&
                          actionButton(item, 'remove_content', item.targetType === 'meetup' ? 'Cancel meetup' : 'Remove content', <EyeOff className="w-3.5 h-3.5" />, 'border border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100', true)}
                        {item.targetType !== 'member' &&
                          item.content?.status === 'removed' &&
                          actionButton(item, 'restore_content', item.targetType === 'meetup' ? 'Reinstate meetup' : 'Restore content', <RotateCcw className="w-3.5 h-3.5" />, 'border border-[var(--border-subtle)] bg-[var(--bg-canvas)]')}
                        {item.reportedParent &&
                          (item.reportedParent.membershipStatus === 'active' || item.reportedParent.membershipStatus === 'pending') &&
                          actionButton(item, 'remove_member', 'Remove member from circle', <UserMinus className="w-3.5 h-3.5" />, 'bg-rose-600 text-white hover:bg-rose-700', true)}
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
