import React, { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, MapPin, MessagesSquare, Settings2, Users } from 'lucide-react';
import { fetchCircleMeetups, type Meetup } from '../lib/api/index.ts';
import { CircleFeed } from './CircleFeed';
import { CircleMeetups, formatMeetupWhen } from './CircleMeetups';
import { CircleMembers } from './CircleMembers';
import { HostCirclePanel } from './HostCirclePanel';

export type CircleTab = 'posts' | 'meetups' | 'members' | 'manage';

interface CircleSpaceProps {
  circleId: string;
  circleName: string;
  role: 'member' | 'host';
  initialTab?: CircleTab;
  onBack: () => void;
  onOpenAccount?: () => void;
}

/** A circle the parent belongs to: Posts (feed), Meetups, Members and, for hosts, Manage circle. */
export const CircleSpace: React.FC<CircleSpaceProps> = ({ circleId, circleName, role, initialTab = 'posts', onBack, onOpenAccount }) => {
  const [tab, setTab] = useState<CircleTab>(initialTab === 'manage' && role !== 'host' ? 'posts' : initialTab);
  const [upcoming, setUpcoming] = useState<Meetup[]>([]);

  useEffect(() => {
    if (tab !== 'posts') return;
    let active = true;
    fetchCircleMeetups(circleId, 'upcoming').then((res) => {
      if (active && res.data) setUpcoming(res.data.meetups.filter((m) => m.status === 'scheduled').slice(0, 2));
    });
    return () => {
      active = false;
    };
  }, [circleId, tab]);

  const tabs: { key: CircleTab; label: string; icon: React.ReactNode }[] = [
    { key: 'posts', label: 'Posts', icon: <MessagesSquare className="w-4 h-4" aria-hidden="true" /> },
    { key: 'meetups', label: 'Meetups', icon: <CalendarDays className="w-4 h-4" aria-hidden="true" /> },
    { key: 'members', label: 'Members', icon: <Users className="w-4 h-4" aria-hidden="true" /> },
    ...(role === 'host' ? [{ key: 'manage' as const, label: 'Manage circle', icon: <Settings2 className="w-4 h-4" aria-hidden="true" /> }] : []),
  ];

  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-teal)] hover:underline">
        <ArrowLeft className="w-4 h-4" aria-hidden="true" /> All circles
      </button>

      <header className="gs-card rounded-2xl p-5 sm:p-6 space-y-2">
        <p className="text-xs font-mono font-semibold text-[var(--accent-amber)]">
          Your circle · members only{role === 'host' ? ' · you are the host' : ''}
        </p>
        <h2 className="font-display text-2xl font-bold text-[var(--text-main)]">{circleName}</h2>
        <p className="text-sm text-[var(--text-muted)]">Only members of this circle can see its posts and meetups. Children never get access.</p>
        <div className="flex flex-wrap gap-2 pt-2" role="tablist" aria-label={`${circleName} sections`}>
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={`h-9 px-3.5 rounded-xl text-sm font-semibold border inline-flex items-center gap-1.5 ${
                tab === t.key ? 'bg-[var(--text-main)] text-white border-transparent' : 'bg-[var(--bg-surface)] border-[var(--border-subtle)]'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
      </header>

      {tab === 'posts' && (
        <>
          {upcoming.length > 0 && (
            <section className="gs-card rounded-2xl p-4 space-y-2" aria-label="Upcoming meetups">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[var(--text-main)] inline-flex items-center gap-1.5">
                  <CalendarDays className="w-4 h-4 text-[var(--accent-teal)]" aria-hidden="true" /> Upcoming meetups
                </p>
                <button type="button" onClick={() => setTab('meetups')} className="text-xs font-semibold text-[var(--accent-teal)] hover:underline">
                  See all
                </button>
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {upcoming.map((m) => (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => setTab('meetups')}
                      className="w-full text-left rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-3 py-2 hover:border-[var(--accent-teal)]"
                    >
                      <p className="text-sm font-semibold text-[var(--text-main)] truncate">{m.title}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">{formatMeetupWhen(m.startsAt, m.endsAt)}</p>
                      <p className="text-[11px] text-[var(--text-muted)] inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3" aria-hidden="true" /> {m.venueName} · {m.goingFamilies}/{m.maxFamilies} families
                        {m.myRsvp?.status === 'going' ? ' · you’re going' : m.myRsvp?.status === 'waitlist' ? ' · on waitlist' : ''}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <CircleFeed circleId={circleId} circleName={circleName} onBack={onBack} onOpenAccount={onOpenAccount} embedded />
        </>
      )}
      {tab === 'meetups' && <CircleMeetups circleId={circleId} onOpenAccount={onOpenAccount} />}
      {tab === 'members' && <CircleMembers circleId={circleId} />}
      {tab === 'manage' && role === 'host' && <HostCirclePanel circleId={circleId} />}
    </div>
  );
};
