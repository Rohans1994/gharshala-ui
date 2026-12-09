import React, { useEffect, useState } from 'react';
import { Crown, Loader2, MapPin } from 'lucide-react';
import { CIRCLE_STAGE_LABELS, fetchCircleDirectory, type HostMember } from '../lib/api/index.ts';

const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : '';

/** Circle › Members: who else is in the circle (first name, area, children's levels). Members only. */
export const CircleMembers: React.FC<{ circleId: string }> = ({ circleId }) => {
  const [members, setMembers] = useState<HostMember[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchCircleDirectory(circleId).then((res) => {
      if (!active) return;
      if (res.error || !res.data) setError(res.error || 'Could not load members.');
      else setMembers(res.data.members);
    });
    return () => {
      active = false;
    };
  }, [circleId]);

  if (error) {
    return (
      <p role="alert" className="gs-card rounded-2xl p-6 text-sm text-rose-800 bg-rose-50 border border-rose-200">
        {error}
      </p>
    );
  }
  if (!members) {
    return (
      <p className="text-sm text-[var(--text-muted)] inline-flex items-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Loading members…
      </p>
    );
  }

  return (
    <section className="gs-card rounded-2xl p-5 space-y-3" aria-labelledby="circle-members-title">
      <div>
        <h3 id="circle-members-title" className="font-display text-lg font-bold text-[var(--text-main)]">
          {members.length} {members.length === 1 ? 'family' : 'families'} in this circle
        </h3>
        <p className="text-xs text-[var(--text-muted)]">Only members can see this list. We show first names and areas only.</p>
      </div>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {members.map((m) => (
          <li key={m.memberId} className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-3 py-2.5 space-y-1">
            <p className="text-sm font-semibold text-[var(--text-main)] inline-flex items-center gap-1.5">
              {m.isMe ? 'You' : m.name}
              {m.role === 'host' && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800">
                  <Crown className="w-3 h-3" aria-hidden="true" /> Host
                </span>
              )}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] flex flex-wrap items-center gap-1">
              {m.area && (
                <span className="inline-flex items-center gap-0.5">
                  <MapPin className="w-3 h-3" aria-hidden="true" /> {m.area} ·
                </span>
              )}
              {m.joinedAt ? `member since ${formatDate(m.joinedAt)}` : ''}
            </p>
            {m.stages.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {m.stages.map((s) => (
                  <span key={s} className="px-1.5 py-0.5 rounded bg-[var(--accent-teal-soft)] text-[var(--accent-teal-hover)] text-[10px] font-semibold">
                    {CIRCLE_STAGE_LABELS[s]}
                  </span>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};
