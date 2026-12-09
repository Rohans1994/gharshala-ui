import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BadgeCheck, Check, Crown, Loader2, RotateCcw, ShieldAlert, UserMinus, X } from 'lucide-react';
import {
  decideCircleMember,
  fetchCircleMembers,
  type AdminSession,
  type CircleMember,
  type CircleMemberAction,
} from '../lib/api/index.ts';

interface AdminCircleMembersPanelProps {
  session: AdminSession;
  circleId: string;
  /** Called after a change so the circle list can refresh its member / request counts. */
  onChanged?: () => void;
}

type Tab = 'requests' | 'members' | 'past';

const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

const PAST_LABEL: Record<string, string> = { left: 'Left', rejected: 'Declined', removed: 'Removed' };

/** Admin › circle card › members: join requests, members (host role) and past members. */
export const AdminCircleMembersPanel: React.FC<AdminCircleMembersPanelProps> = ({ session, circleId, onChanged }) => {
  const [members, setMembers] = useState<CircleMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetchCircleMembers(session, circleId);
    setLoading(false);
    if (res.error) setError(res.error);
    else {
      setError('');
      setMembers(res.members ?? []);
    }
  }, [session, circleId]);

  useEffect(() => {
    void load();
  }, [load]);

  const groups = useMemo(
    () => ({
      requests: members.filter((m) => m.status === 'pending'),
      members: members.filter((m) => m.status === 'active'),
      past: members.filter((m) => m.status === 'left' || m.status === 'rejected' || m.status === 'removed'),
    }),
    [members]
  );
  // Open on requests when there are any, otherwise on members.
  const activeTab: Tab = tab ?? (groups.requests.length > 0 ? 'requests' : 'members');

  const act = async (member: CircleMember, action: CircleMemberAction) => {
    setBusyId(member.id);
    setError('');
    const res = await decideCircleMember(session, circleId, member.id, action);
    setBusyId(null);
    setConfirmRemoveId(null);
    if (res.error) {
      setError(res.error);
      return;
    }
    setMembers(res.members ?? []);
    onChanged?.();
  };

  const btn =
    'h-8 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent-teal)]';

  const actions = (m: CircleMember) => {
    const busy = busyId === m.id;
    if (m.status === 'pending') {
      const verified = m.verificationStatus === 'verified';
      return (
        <>
          <button
            type="button"
            disabled={busy || !verified}
            title={verified ? undefined : 'Their Government ID is not verified'}
            onClick={() => void act(m, 'approve')}
            className={`${btn} bg-emerald-700 text-white hover:bg-emerald-800`}
          >
            <Check className="w-3.5 h-3.5" /> Approve
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void act(m, 'reject')}
            className={`${btn} border border-[var(--border-subtle)] bg-[var(--bg-canvas)]`}
          >
            <X className="w-3.5 h-3.5" /> Decline
          </button>
        </>
      );
    }
    if (m.status === 'active') {
      if (confirmRemoveId === m.id) {
        return (
          <>
            <span className="text-[11px] text-[var(--text-main)]">Remove from circle?</span>
            <button
              type="button"
              disabled={busy}
              onClick={() => void act(m, 'remove')}
              className={`${btn} bg-rose-600 text-white hover:bg-rose-700`}
            >
              Yes, remove
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmRemoveId(null)}
              className={`${btn} border border-[var(--border-subtle)]`}
            >
              Keep
            </button>
          </>
        );
      }
      return (
        <>
          <button
            type="button"
            disabled={busy}
            onClick={() => void act(m, m.role === 'host' ? 'make_member' : 'make_host')}
            className={`${btn} border border-[var(--border-subtle)] bg-[var(--bg-canvas)]`}
          >
            <Crown className="w-3.5 h-3.5 text-[var(--accent-amber)]" /> {m.role === 'host' ? 'Remove host role' : 'Make host'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setConfirmRemoveId(m.id)}
            className={`${btn} border border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100`}
          >
            <UserMinus className="w-3.5 h-3.5" /> Remove
          </button>
        </>
      );
    }
    if (m.status === 'removed') {
      return (
        <button
          type="button"
          disabled={busy}
          onClick={() => void act(m, 'restore')}
          className={`${btn} border border-[var(--border-subtle)] bg-[var(--bg-canvas)]`}
        >
          <RotateCcw className="w-3.5 h-3.5" /> Restore
        </button>
      );
    }
    return null;
  };

  const list = groups[activeTab];

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 space-y-3">
      <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Circle members">
        {(
          [
            ['requests', `Requests (${groups.requests.length})`],
            ['members', `Members (${groups.members.length})`],
            ['past', `Past (${groups.past.length})`],
          ] as [Tab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={activeTab === key}
            onClick={() => setTab(key)}
            className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold border ${
              activeTab === key
                ? 'bg-[var(--accent-teal)] text-white border-transparent'
                : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-main)]'
            }`}
          >
            {label}
          </button>
        ))}
        {loading && <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--text-muted)]" aria-label="Loading" />}
      </div>

      {error && (
        <p role="alert" className="text-xs rounded-lg bg-rose-50 border border-rose-200 text-rose-800 px-3 py-2">
          {error}
        </p>
      )}

      {!loading && list.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)]">
          {activeTab === 'requests'
            ? 'No join requests waiting.'
            : activeTab === 'members'
              ? 'Nobody has joined yet.'
              : 'No past members.'}
        </p>
      ) : (
        <ul className="divide-y divide-[var(--border-subtle)]">
          {list.map((m) => (
            <li key={m.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--text-main)] inline-flex items-center gap-1.5 flex-wrap">
                  {m.name}
                  {m.role === 'host' && m.status === 'active' && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800">
                      <Crown className="w-3 h-3" /> Host
                    </span>
                  )}
                  {m.verificationStatus === 'verified' ? (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700">
                      <BadgeCheck className="w-3 h-3" /> ID verified
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-700">
                      <ShieldAlert className="w-3 h-3" /> ID {m.verificationStatus}
                    </span>
                  )}
                  {activeTab === 'past' && (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700">
                      {PAST_LABEL[m.status] ?? m.status}
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] font-mono truncate">
                  {[m.email, m.phone, m.pincode && `PIN ${m.pincode}`, m.neighbourhood].filter(Boolean).join(' · ')}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {m.status === 'active'
                    ? `Joined ${formatDate(m.joinedAt)}`
                    : m.status === 'pending'
                      ? `Asked ${formatDate(m.requestedAt)}`
                      : `${PAST_LABEL[m.status] ?? 'Updated'} ${formatDate(m.decidedAt ?? m.requestedAt)}${
                          m.decidedBy ? ` by ${m.decidedBy}` : ''
                        }`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">{actions(m)}</div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
