import React, { useEffect, useRef, useState } from 'react';
import {
  BadgeCheck,
  CalendarDays,
  Clock,
  Compass,
  Crown,
  Loader2,
  LogOut,
  MapPin,
  MessagesSquare,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import communityImage from '../assets/images/solution_mumbai_pincode_pods_1794656641859.jpg';
import {
  CIRCLE_STAGE_LABELS,
  fetchMyCircles,
  fetchMyMeetups,
  joinCircle,
  leaveCircle,
  type CircleStage,
  type Meetup,
  type ParentCircle,
  type ParentCircles,
} from '../lib/api/index.ts';
import { CircleSpace, type CircleTab } from './CircleSpace';
import { formatMeetupWhen } from './CircleMeetups';

/** Open a circle (and one of its tabs) from outside, e.g. from a notification. `nonce` makes repeats work. */
export interface CommunityOpenTarget {
  circleId: string | null;
  tab: 'circles' | CircleTab;
  nonce: number;
}

interface CommunityCirclesSectionProps {
  /** Opens the parent account page (to add a PIN code or verify ID). */
  onOpenAccount?: () => void;
  openTarget?: CommunityOpenTarget | null;
}

const stageChips = (counts: Record<CircleStage, number>) =>
  (Object.keys(CIRCLE_STAGE_LABELS) as CircleStage[])
    .filter((s) => s !== 'NOT_SURE' && counts[s] > 0)
    .map((s) => (
      <span
        key={s}
        className="inline-flex items-center px-2 py-0.5 rounded-md bg-[var(--accent-teal-soft)] text-[var(--accent-teal-hover)] text-[11px] font-semibold"
      >
        {CIRCLE_STAGE_LABELS[s]} · {counts[s]}
      </span>
    ));

/**
 * Parent dashboard › Community: neighbourhood circles near the family's PIN code (active circles
 * only). Circles the parent belongs to come first. Joining needs an admin-verified Government ID;
 * 'request' circles need an admin's approval. Members open a circle to see its feed (in-app only).
 */
export const CommunityCirclesSection: React.FC<CommunityCirclesSectionProps> = ({ onOpenAccount, openTarget }) => {
  const [data, setData] = useState<ParentCircles | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [openCircle, setOpenCircle] = useState<{ id: string; name: string; role: 'member' | 'host'; tab?: CircleTab; nonce?: number } | null>(null);
  const handledTarget = useRef<number | null>(null);
  const [myMeetups, setMyMeetups] = useState<Meetup[]>([]);
  const [confirmLeaveId, setConfirmLeaveId] = useState<string | null>(null);
  const [cardMessage, setCardMessage] = useState<{ id: string; tone: 'error' | 'success'; text: string } | null>(null);

  // Follow an outside request (notification) once the circles have loaded.
  useEffect(() => {
    if (!openTarget || !data || handledTarget.current === openTarget.nonce) return;
    handledTarget.current = openTarget.nonce;
    const circle = openTarget.circleId ? data.circles.find((c) => c.id === openTarget.circleId) : undefined;
    if (openTarget.tab === 'circles' || !circle || circle.membership?.status !== 'active') {
      setOpenCircle(null);
      return;
    }
    setOpenCircle({ id: circle.id, name: circle.name, role: circle.membership.role, tab: openTarget.tab, nonce: openTarget.nonce });
  }, [openTarget, data]);

  // Upcoming meetups the parent is going to (quietly empty until meetups are set up on the server).
  useEffect(() => {
    if (!data?.joiningAvailable || openCircle) return;
    let active = true;
    fetchMyMeetups().then((res) => {
      if (active) setMyMeetups(res.data ?? []);
    });
    return () => {
      active = false;
    };
  }, [data?.joiningAvailable, openCircle]);

  useEffect(() => {
    let active = true;
    fetchMyCircles().then((res) => {
      if (!active) return;
      setLoading(false);
      if (res.error) setError(res.error);
      else setData(res.data ?? null);
    });
    return () => {
      active = false;
    };
  }, []);

  const accountLink = (label: string) =>
    onOpenAccount ? (
      <button
        type="button"
        onClick={onOpenAccount}
        className="font-semibold text-[var(--accent-teal)] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent-teal)] rounded"
      >
        {label}
      </button>
    ) : (
      <strong className="text-[var(--text-main)]">{label}</strong>
    );

  const verified = data?.verificationStatus === 'verified';

  const runAction = async (circle: ParentCircle, kind: 'join' | 'leave') => {
    setBusyId(circle.id);
    setCardMessage(null);
    const res = kind === 'join' ? await joinCircle(circle.id) : await leaveCircle(circle.id);
    setBusyId(null);
    setConfirmLeaveId(null);
    if (res.error || !res.data) {
      setCardMessage({ id: circle.id, tone: 'error', text: res.error || 'Something went wrong. Please try again.' });
      return;
    }
    setData(res.data);
    const now = res.data.circles.find((c) => c.id === circle.id)?.membership?.status;
    setCardMessage({
      id: circle.id,
      tone: 'success',
      text:
        kind === 'leave'
          ? `You left ${circle.name}.`
          : now === 'pending'
            ? 'Request sent. The GharShalaHub team will review it shortly.'
            : `Welcome to ${circle.name}!`,
    });
  };

  const buttonBase =
    'inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3.5 rounded-xl text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-teal)] disabled:opacity-60';

  const footer = (circle: ParentCircle) => {
    const busy = busyId === circle.id;
    const status = circle.membership?.status;
    if (!data?.joiningAvailable) {
      return (
        <span className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-muted)]">
          Joining opens soon
        </span>
      );
    }
    if (status === 'active' || status === 'pending') {
      const leaveLabel = status === 'active' ? 'Leave circle' : 'Cancel request';
      return confirmLeaveId === circle.id ? (
        <span className="inline-flex flex-wrap items-center gap-2">
          <span className="text-xs text-[var(--text-main)]">
            {status === 'active' ? 'Leave this circle?' : 'Cancel your request?'}
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={() => void runAction(circle, 'leave')}
            className={`${buttonBase} bg-rose-600 text-white hover:bg-rose-700`}
          >
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />} Yes, {leaveLabel.toLowerCase()}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setConfirmLeaveId(null)}
            className={`${buttonBase} gs-btn-outline`}
          >
            Keep
          </button>
        </span>
      ) : (
        <span className="inline-flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setConfirmLeaveId(circle.id)}
            className={`${buttonBase} gs-btn-outline`}
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" /> {leaveLabel}
          </button>
          {status === 'active' && (
            <button
              type="button"
              onClick={() => setOpenCircle({ id: circle.id, name: circle.name, role: circle.membership?.role ?? 'member' })}
              className={`${buttonBase} gs-btn-primary`}
            >
              <MessagesSquare className="w-3.5 h-3.5" aria-hidden="true" /> Open circle
            </button>
          )}
        </span>
      );
    }
    switch (circle.joinBlockedReason) {
      case 'removed':
        return <span className="text-xs font-semibold text-rose-700">Removed by the GharShalaHub team</span>;
      case 'blocked':
        return <span className="text-xs font-semibold text-rose-700">Account restricted. Please contact support</span>;
      case 'id_pending':
        return (
          <span className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" /> ID under review
          </span>
        );
      case 'verify_id':
      case 'id_rejected':
        return onOpenAccount ? (
          <button type="button" onClick={onOpenAccount} className={`${buttonBase} gs-btn-outline`}>
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-teal)]" aria-hidden="true" /> Verify ID to join
          </button>
        ) : (
          <span className="text-xs font-semibold text-[var(--text-muted)]">Verify your ID to join</span>
        );
      default:
        if (!circle.withinArea) return null;
        return (
          <button
            type="button"
            disabled={busy}
            onClick={() => void runAction(circle, 'join')}
            className={`${buttonBase} gs-btn-primary`}
          >
            {busy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {status === 'rejected' ? 'Ask again' : circle.joinPolicy === 'request' ? 'Request to join' : 'Join circle'}
          </button>
        );
    }
  };

  const statusLine = (circle: ParentCircle) => {
    const m = circle.membership;
    if (m?.status === 'active') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
          {m.role === 'host' ? <Crown className="w-3.5 h-3.5" aria-hidden="true" /> : <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />}
          {m.role === 'host' ? 'You host this circle' : 'You’re a member'}
        </span>
      );
    }
    if (m?.status === 'pending') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
          <Clock className="w-3.5 h-3.5" aria-hidden="true" /> Request sent, waiting for approval
        </span>
      );
    }
    if (m?.status === 'rejected') {
      return <span className="text-xs text-[var(--text-muted)]">Your last request was declined. You can ask again.</span>;
    }
    return (
      <span className="text-xs text-[var(--text-muted)]">
        {circle.joinPolicy === 'request' ? 'Join on request' : 'Open to verified families nearby'}
      </span>
    );
  };

  if (openCircle) {
    return (
      <CircleSpace
        key={`${openCircle.id}:${openCircle.nonce ?? 0}`}
        circleId={openCircle.id}
        circleName={openCircle.name}
        role={openCircle.role}
        initialTab={openCircle.tab}
        onOpenAccount={onOpenAccount}
        onBack={() => {
          setOpenCircle(null);
          void fetchMyCircles().then((res) => res.data && setData(res.data));
        }}
      />
    );
  }

  const firstNotJoined = data?.circles.find((c) => !c.membership || !['active', 'pending'].includes(c.membership.status))?.id;

  return (
    <div className="space-y-5">
      {/* Intro */}
      <section className="gs-card rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-[1fr_minmax(0,0.8fr)]">
        <div className="p-6 sm:p-8 space-y-3">
          <p className="text-xs font-mono font-semibold text-[var(--accent-amber)] tracking-wide">
            Community · Neighbourhood Circles
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-main)]">
            Homeschooling families near you
          </h2>
          <p className="text-sm text-[var(--text-muted)] leading-relaxed max-w-xl">
            A circle is a group of homeschooling families within a few kilometres of each other, for park meetups, study
            pods and swapping books. Circles are parent-only: children never get chat or login access.
          </p>
          {data?.pincode && (
            <p className="text-xs font-mono text-[var(--text-muted)] inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[var(--accent-teal)]" /> Showing circles around PIN {data.pincode}
            </p>
          )}
        </div>
        <img src={communityImage} alt="Homeschooling families learning together" className="w-full h-full min-h-44 object-cover" />
      </section>

      {loading ? (
        <p className="text-sm text-[var(--text-muted)] inline-flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Finding circles near you…
        </p>
      ) : error ? (
        <p role="alert" className="gs-card rounded-2xl p-6 text-sm text-rose-800 bg-rose-50 border border-rose-200">
          {error}
        </p>
      ) : !data?.pincode ? (
        <div className="gs-card rounded-2xl p-6 text-sm text-[var(--text-muted)] space-y-1">
          <p className="font-display font-bold text-lg text-[var(--text-main)]">Add your PIN code to see circles</p>
          <p>Circles are matched by distance from your home PIN code. {accountLink('Add it in your account')}.</p>
        </div>
      ) : !data.pincodeLocated ? (
        <div className="gs-card rounded-2xl p-6 text-sm text-[var(--text-muted)] space-y-1">
          <p className="font-display font-bold text-lg text-[var(--text-main)]">We couldn’t place PIN {data.pincode} on the map</p>
          <p>Please check the PIN code in {accountLink('your account')}.</p>
        </div>
      ) : data.circles.length === 0 ? (
        <div className="gs-card rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row gap-4 items-start">
          <Compass className="w-10 h-10 text-[var(--accent-teal)] shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-display font-bold text-lg text-[var(--text-main)]">No circle near you yet</p>
            <p className="text-sm text-[var(--text-muted)]">
              We open a circle as soon as enough families nearby sign up. We’ll let you know here when one opens around
              PIN {data.pincode}.
            </p>
          </div>
        </div>
      ) : (
        <>
          {myMeetups.length > 0 && (
            <section className="gs-card rounded-2xl p-5 space-y-3" aria-labelledby="my-meetups-title">
              <h3 id="my-meetups-title" className="font-display text-lg font-bold text-[var(--text-main)] inline-flex items-center gap-2">
                <CalendarDays className="w-5 h-5 text-[var(--accent-teal)]" aria-hidden="true" /> Your upcoming meetups
              </h3>
              <ul className="divide-y divide-[var(--border-subtle)]">
                {myMeetups.map((m) => (
                  <li key={m.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className={`text-sm font-semibold text-[var(--text-main)] ${m.status === 'cancelled' ? 'line-through' : ''}`}>{m.title}</p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {formatMeetupWhen(m.startsAt, m.endsAt)} · {m.venueName} · {m.circleName}
                      </p>
                      <p
                        className={`text-[11px] font-semibold ${
                          m.status === 'cancelled' ? 'text-rose-700' : m.myRsvp?.status === 'waitlist' ? 'text-amber-700' : 'text-emerald-700'
                        }`}
                      >
                        {m.status === 'cancelled'
                          ? 'Cancelled'
                          : m.myRsvp?.status === 'waitlist'
                            ? `On the waitlist${m.myRsvp.waitlistPosition ? ` (#${m.myRsvp.waitlistPosition})` : ''}`
                            : 'You’re going'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenCircle({
                          id: m.circleId,
                          name: m.circleName,
                          role: data.circles.find((c) => c.id === m.circleId)?.membership?.role ?? 'member',
                          tab: 'meetups',
                        })
                      }
                      className={`${buttonBase} gs-btn-outline`}
                    >
                      View
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <ul className="grid grid-cols-1 lg:grid-cols-2 gap-4" aria-label="Circles near you">
            {data.circles.map((circle, i) => (
              <li key={circle.id} className="gs-card rounded-2xl p-5 sm:p-6 space-y-3 flex flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {circle.id === firstNotJoined && circle.withinArea && i <= 3 && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-[var(--accent-amber)] mb-1">
                        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" /> Nearest to you
                      </span>
                    )}
                    <h3 className="font-display text-xl font-bold text-[var(--text-main)]">{circle.name}</h3>
                    <p className="text-xs font-mono text-[var(--text-muted)] mt-0.5">
                      {circle.distanceKm.toFixed(1)} km from you{circle.district ? ` · ${circle.district}` : ''} ·{' '}
                      {circle.radiusKm} km circle
                    </p>
                  </div>
                  <span className="shrink-0 flex flex-col items-end gap-1">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--text-main)]">
                      <Users className="w-3.5 h-3.5 text-[var(--accent-teal)]" aria-hidden="true" />
                      {circle.families} {circle.families === 1 ? 'family' : 'families'} nearby
                    </span>
                    {data.joiningAvailable && (
                      <span className="text-[11px] font-mono text-[var(--text-muted)]">
                        {circle.memberCount} {circle.memberCount === 1 ? 'member' : 'members'} joined
                      </span>
                    )}
                  </span>
                </div>

                {circle.description && <p className="text-sm text-[var(--text-muted)]">{circle.description}</p>}

                {Object.values(circle.stageCounts).some((n) => n > 0) && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-[var(--text-muted)]">Children:</span>
                    {stageChips(circle.stageCounts)}
                  </div>
                )}

                {circle.localities.length > 0 && (
                  <p className="text-xs text-[var(--text-muted)]">
                    <strong className="text-[var(--text-main)]">Areas:</strong> {circle.localities.join(', ')}
                  </p>
                )}

                {!circle.withinArea && (
                  <p className="text-xs rounded-lg bg-amber-50 border border-amber-200 text-amber-800 px-3 py-2">
                    Your profile PIN code is now outside this circle’s area. You can stay, or leave and join a circle
                    closer to your new home.
                  </p>
                )}

                <div className="mt-auto pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
                  {statusLine(circle)}
                  {footer(circle)}
                </div>
                {cardMessage?.id === circle.id && (
                  <p
                    role={cardMessage.tone === 'error' ? 'alert' : 'status'}
                    className={`text-xs rounded-lg px-3 py-2 ${
                      cardMessage.tone === 'error'
                        ? 'bg-rose-50 border border-rose-200 text-rose-800'
                        : 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                    }`}
                  >
                    {cardMessage.text}
                  </p>
                )}
              </li>
            ))}
          </ul>

          <p
            className={`flex items-start gap-2 rounded-xl px-4 py-3 text-xs border ${
              verified
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-[var(--accent-teal-soft)] border-transparent text-[var(--text-main)]'
            }`}
          >
            {verified ? (
              <>
                <BadgeCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                {data.joiningAvailable
                  ? 'Your ID is verified, so you can join circles near you.'
                  : 'Your ID is verified. You’ll be able to join as soon as joining opens.'}
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4 shrink-0 text-[var(--accent-teal)]" aria-hidden="true" />
                <span>
                  {data.verificationStatus === 'pending'
                    ? 'Your Government ID is being reviewed. You can join circles once our team approves it.'
                    : <>Only parents with a verified Government ID can join circles, to keep every circle safe. {accountLink('Verify your ID')} to join.</>}
                </span>
              </>
            )}
          </p>
        </>
      )}
    </div>
  );
};
