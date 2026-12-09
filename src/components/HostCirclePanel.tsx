import React, { useEffect, useState } from 'react';
import { Check, Crown, Info, Loader2, X } from 'lucide-react';
import {
  CIRCLE_STAGE_LABELS,
  fetchHostCircle,
  hostDecideRequest,
  hostUpdateDescription,
  type HostCircle,
  type HostMember,
} from '../lib/api/index.ts';

const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

/**
 * Circle › Manage circle (hosts only): approve or decline join requests, see members and edit the
 * circle description. Hosts cannot remove members; only GharShala admins can.
 */
export const HostCirclePanel: React.FC<{ circleId: string }> = ({ circleId }) => {
  const [data, setData] = useState<HostCircle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [savingDesc, setSavingDesc] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    fetchHostCircle(circleId).then((res) => {
      if (!active) return;
      setLoading(false);
      if (res.error || !res.data) return setError(res.error || 'Could not load your circle.');
      setData(res.data);
      setDescription(res.data.circle.description ?? '');
    });
    return () => {
      active = false;
    };
  }, [circleId]);

  const decide = async (m: HostMember, action: 'approve' | 'reject') => {
    setBusyId(m.memberId);
    setError('');
    const res = await hostDecideRequest(circleId, m.memberId, action);
    setBusyId(null);
    if (res.error || !res.data) return setError(res.error || 'Could not update the request.');
    setData(res.data);
    setMessage(action === 'approve' ? `${m.name} is now a member.` : `You declined ${m.name}’s request.`);
  };

  const saveDescription = async () => {
    setSavingDesc(true);
    setError('');
    const res = await hostUpdateDescription(circleId, description);
    setSavingDesc(false);
    if (res.error || !res.data) return setError(res.error || 'Could not save the description.');
    setData(res.data);
    setMessage('Circle description saved.');
  };

  const stageChips = (m: HostMember) =>
    m.stages.map((s) => (
      <span key={s} className="px-1.5 py-0.5 rounded bg-[var(--accent-teal-soft)] text-[var(--accent-teal-hover)] text-[10px] font-semibold">
        {CIRCLE_STAGE_LABELS[s]}
      </span>
    ));

  if (loading) {
    return (
      <p className="text-sm text-[var(--text-muted)] inline-flex items-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Loading…
      </p>
    );
  }
  if (!data) {
    return (
      <p role="alert" className="gs-card rounded-2xl p-6 text-sm text-rose-800 bg-rose-50 border border-rose-200">
        {error}
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {message && (
        <p role="status" className="text-sm rounded-xl px-4 py-3 bg-emerald-50 border border-emerald-200 text-emerald-800">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm rounded-xl px-4 py-3 bg-rose-50 border border-rose-200 text-rose-800">
          {error}
        </p>
      )}

      <section className="gs-card rounded-2xl p-5 space-y-3" aria-labelledby="host-requests-title">
        <h3 id="host-requests-title" className="font-display text-lg font-bold text-[var(--text-main)]">
          Join requests ({data.requests.length})
        </h3>
        {data.circle.joinPolicy === 'open_nearby' && data.requests.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">
            This circle is open: verified families nearby join straight away, so there are no requests to review.
          </p>
        ) : data.requests.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">No requests waiting.</p>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)]">
            {data.requests.map((m) => (
              <li key={m.memberId} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-[var(--text-main)]">{m.name}</p>
                  <p className="text-[11px] text-[var(--text-muted)] flex flex-wrap items-center gap-1">
                    {m.area ? `${m.area} · ` : ''}asked {formatDate(m.requestedAt)} {stageChips(m)}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    disabled={busyId === m.memberId}
                    onClick={() => void decide(m, 'approve')}
                    className="h-8 px-3 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 inline-flex items-center gap-1 disabled:opacity-60"
                  >
                    {busyId === m.memberId ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />} Approve
                  </button>
                  <button
                    type="button"
                    disabled={busyId === m.memberId}
                    onClick={() => void decide(m, 'reject')}
                    className="gs-btn-outline h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-60"
                  >
                    <X className="w-3.5 h-3.5" /> Decline
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="gs-card rounded-2xl p-5 space-y-3" aria-labelledby="host-members-title">
        <h3 id="host-members-title" className="font-display text-lg font-bold text-[var(--text-main)]">
          Members ({data.members.length})
        </h3>
        <ul className="divide-y divide-[var(--border-subtle)]">
          {data.members.map((m) => (
            <li key={m.memberId} className="py-2.5">
              <p className="text-sm font-semibold text-[var(--text-main)] inline-flex items-center gap-1.5">
                {m.isMe ? 'You' : m.name}
                {m.role === 'host' && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800">
                    <Crown className="w-3 h-3" aria-hidden="true" /> Host
                  </span>
                )}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] flex flex-wrap items-center gap-1">
                {m.area ? `${m.area} · ` : ''}joined {formatDate(m.joinedAt)} {stageChips(m)}
              </p>
            </li>
          ))}
        </ul>
        <p className="text-xs text-[var(--text-muted)] inline-flex items-start gap-1.5">
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
          Only the GharShalaHub team can remove members. If someone breaks the guidelines, report them from their post or
          comment.
        </p>
      </section>

      <section className="gs-card rounded-2xl p-5 space-y-3" aria-labelledby="host-description-title">
        <h3 id="host-description-title" className="font-display text-lg font-bold text-[var(--text-main)]">
          Circle description
        </h3>
        <p className="text-xs text-[var(--text-muted)]">Shown to families near you when they look for circles.</p>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={2000}
          rows={3}
          aria-label="Circle description"
          placeholder="e.g. Weekend park meetups and a monthly library visit for families around Bhandup."
          className="gs-input w-full rounded-xl px-3 py-2 text-sm"
        />
        <button
          type="button"
          disabled={savingDesc || description === (data.circle.description ?? '')}
          onClick={() => void saveDescription()}
          className="gs-btn-primary min-h-[38px] px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
        >
          {savingDesc && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />} Save description
        </button>
      </section>
    </div>
  );
};
