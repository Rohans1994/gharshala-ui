import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Crown,
  EyeOff,
  Flag,
  ImagePlus,
  Loader2,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  COMMENT_MAX_CHARS,
  POST_MAX_CHARS,
  acceptCommunityGuidelines,
  createCircleComment,
  createCirclePost,
  deleteCircleComment,
  deleteCirclePost,
  fetchCircleFeed,
  moderateCircleComment,
  moderateCirclePost,
  pinCirclePost,
  updateCircleComment,
  updateCirclePost,
  uploadCirclePhoto,
  type CircleFeed as CircleFeedData,
  type FeedAuthor,
  type FeedComment,
  type FeedPost,
  type PostMutation,
} from '../lib/api/index.ts';
import { CircleFeedReportDialog, type ReportTarget } from './CircleFeedReportDialog';

interface CircleFeedProps {
  circleId: string;
  circleName: string;
  onBack: () => void;
  onOpenAccount?: () => void;
  /** Inside the circle tabs: the parent component renders the back link and header. */
  embedded?: boolean;
}

export const COMMUNITY_GUIDELINES: string[] = [
  'Be kind and respectful. Disagree with ideas, never attack people.',
  'Protect children’s privacy: no full names, school or home addresses of children, and no photos showing a child’s face without their parent’s permission.',
  'Meet in public places for meetups, and never share a child’s location or routine publicly.',
  'No selling, advertising or fundraising unless the circle host has allowed it.',
  'Don’t share other parents’ phone numbers, addresses or messages without their consent.',
  'Report anything that worries you. Child-safety reports are hidden straight away and reviewed by our team.',
];

const timeAgo = (iso: string) => {
  const seconds = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const BLOCKED_NOTES: Record<string, string> = {
  verify_id: 'Your Government ID must be verified to post in circles.',
  circle_not_active: 'This circle is paused, so new posts and comments are switched off for now.',
  blocked: 'Your account is restricted. Please contact support.',
};

// ---------------------------------------------------------------------------------------------
// Small building blocks
// ---------------------------------------------------------------------------------------------

interface MenuItem {
  label: string;
  icon: React.ReactNode;
  onSelect: () => void;
  danger?: boolean;
}

/** "More" menu: a button with a small popover list. Closes on outside click and Escape. */
const ActionMenu: React.FC<{ label: string; items: MenuItem[] }> = ({ label, items }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  if (items.length === 0) return null;
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-canvas)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent-teal)]"
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>
      {open && (
        <ul
          role="menu"
          className="absolute right-0 z-20 mt-1 w-56 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-lg py-1"
        >
          {items.map((item) => (
            <li key={item.label} role="none">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
                className={`w-full flex items-center gap-2 px-3 py-2 text-left text-sm hover:bg-[var(--bg-canvas)] ${
                  item.danger ? 'text-rose-700' : 'text-[var(--text-main)]'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const AuthorLine: React.FC<{ author: FeedAuthor; createdAt: string; editedAt: string | null }> = ({ author, createdAt, editedAt }) => (
  <p className="text-sm text-[var(--text-main)] inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
    <span className="font-semibold">{author.isMe ? 'You' : author.name}</span>
    {author.role === 'host' && (
      <span className="inline-flex items-center gap-0.5 text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800">
        <Crown className="w-3 h-3" aria-hidden="true" /> Host
      </span>
    )}
    <span className="text-xs text-[var(--text-muted)]">
      · <time dateTime={createdAt}>{timeAgo(createdAt)}</time>
      {editedAt ? ' · edited' : ''}
    </span>
  </p>
);

const Confirm: React.FC<{ text: string; confirmLabel: string; busy?: boolean; onConfirm: () => void; onCancel: () => void }> = ({
  text,
  confirmLabel,
  busy,
  onConfirm,
  onCancel,
}) => (
  <div className="flex flex-wrap items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2">
    <span className="text-xs text-rose-900">{text}</span>
    <button
      type="button"
      disabled={busy}
      onClick={onConfirm}
      className="h-8 px-3 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 inline-flex items-center gap-1 disabled:opacity-60"
    >
      {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />} {confirmLabel}
    </button>
    <button type="button" disabled={busy} onClick={onCancel} className="h-8 px-3 rounded-lg text-xs font-semibold gs-btn-outline">
      Cancel
    </button>
  </div>
);

// ---------------------------------------------------------------------------------------------
// Post card
// ---------------------------------------------------------------------------------------------

interface PostCardProps {
  post: FeedPost;
  circleId: string;
  canWrite: boolean;
  canModerate: boolean;
  onMutation: (res: PostMutation) => void;
  onReport: (target: ReportTarget) => void;
}

type PendingConfirm =
  | { kind: 'delete-post' }
  | { kind: 'remove-post' }
  | { kind: 'delete-comment'; commentId: string }
  | { kind: 'remove-comment'; commentId: string }
  | null;

const PostCard: React.FC<PostCardProps> = ({ post, circleId, canWrite, canModerate, onMutation, onReport }) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(post.body);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [newComment, setNewComment] = useState('');
  const [showAllComments, setShowAllComments] = useState(false);
  const [confirm, setConfirm] = useState<PendingConfirm>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (fn: () => Promise<{ data?: PostMutation; error?: string }>, after?: () => void) => {
    setBusy(true);
    setError('');
    const res = await fn();
    setBusy(false);
    if (res.error || !res.data) {
      setError(res.error || 'Something went wrong. Please try again.');
      return;
    }
    setConfirm(null);
    after?.();
    onMutation(res.data);
  };

  const mine = post.author.isMe;
  const postMenu: MenuItem[] = [];
  if (mine && canWrite && post.status === 'visible') {
    postMenu.push({ label: 'Edit post', icon: <Pencil className="w-4 h-4" />, onSelect: () => { setDraft(post.body); setEditing(true); } });
  }
  if (mine) postMenu.push({ label: 'Delete post', icon: <Trash2 className="w-4 h-4" />, danger: true, onSelect: () => setConfirm({ kind: 'delete-post' }) });
  if (canModerate && post.status === 'visible') {
    postMenu.push({
      label: post.pinned ? 'Unpin post' : 'Pin to top',
      icon: post.pinned ? <PinOff className="w-4 h-4" /> : <Pin className="w-4 h-4" />,
      onSelect: () => void run(() => pinCirclePost(circleId, post.id, !post.pinned)),
    });
    if (!mine) postMenu.push({ label: 'Remove post (host)', icon: <EyeOff className="w-4 h-4" />, danger: true, onSelect: () => setConfirm({ kind: 'remove-post' }) });
  }
  if (!mine) {
    postMenu.push({
      label: post.reportedByMe ? 'Reported' : 'Report post',
      icon: <Flag className="w-4 h-4" />,
      onSelect: () => !post.reportedByMe && onReport({ targetType: 'post', targetId: post.id, label: 'this post' }),
    });
    postMenu.push({
      label: `Report ${post.author.name}`,
      icon: <Flag className="w-4 h-4" />,
      onSelect: () => onReport({ targetType: 'member', targetId: post.author.id, label: post.author.name }),
    });
  }

  const commentMenu = (c: FeedComment): MenuItem[] => {
    const items: MenuItem[] = [];
    if (c.author.isMe) {
      if (canWrite && c.status === 'visible') {
        items.push({ label: 'Edit comment', icon: <Pencil className="w-4 h-4" />, onSelect: () => { setEditingCommentId(c.id); setCommentDraft(c.body); } });
      }
      items.push({ label: 'Delete comment', icon: <Trash2 className="w-4 h-4" />, danger: true, onSelect: () => setConfirm({ kind: 'delete-comment', commentId: c.id }) });
      return items;
    }
    if (canModerate) items.push({ label: 'Remove comment (host)', icon: <EyeOff className="w-4 h-4" />, danger: true, onSelect: () => setConfirm({ kind: 'remove-comment', commentId: c.id }) });
    items.push({
      label: c.reportedByMe ? 'Reported' : 'Report comment',
      icon: <Flag className="w-4 h-4" />,
      onSelect: () => !c.reportedByMe && onReport({ targetType: 'comment', targetId: c.id, label: 'this comment' }),
    });
    return items;
  };

  const comments = showAllComments ? post.comments : post.comments.slice(-2);

  return (
    <li className="gs-card rounded-2xl p-4 sm:p-5 space-y-3">
      {post.pinned && (
        <p className="text-[11px] font-mono font-semibold text-[var(--accent-amber)] inline-flex items-center gap-1">
          <Pin className="w-3.5 h-3.5" aria-hidden="true" /> Pinned by the host
        </p>
      )}
      <div className="flex items-start justify-between gap-2">
        <AuthorLine author={post.author} createdAt={post.createdAt} editedAt={post.editedAt} />
        <ActionMenu label="Post options" items={postMenu} />
      </div>

      {post.status === 'held' && (
        <p className="text-xs rounded-lg bg-amber-50 border border-amber-200 text-amber-800 px-3 py-2">
          Only you can see this post while our team reviews reports about it.
        </p>
      )}

      {editing ? (
        <div className="space-y-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={POST_MAX_CHARS}
            rows={4}
            aria-label="Edit your post"
            className="gs-input w-full rounded-xl px-3 py-2 text-sm"
          />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy || !draft.trim()}
              onClick={() => void run(() => updateCirclePost(circleId, post.id, draft), () => setEditing(false))}
              className="gs-btn-primary h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-60"
            >
              {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />} Save
            </button>
            <button type="button" onClick={() => setEditing(false)} className="gs-btn-outline h-9 px-3 rounded-lg text-xs font-semibold">
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <p className="text-sm text-[var(--text-main)] whitespace-pre-wrap break-words leading-relaxed">{post.body}</p>
      )}

      {post.photoUrl && (
        <img
          src={post.photoUrl}
          alt={`Photo shared by ${post.author.isMe ? 'you' : post.author.name}`}
          loading="lazy"
          className="w-full max-h-[28rem] object-contain rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
        />
      )}

      {confirm?.kind === 'delete-post' && (
        <Confirm text="Delete this post for everyone?" confirmLabel="Delete" busy={busy} onCancel={() => setConfirm(null)} onConfirm={() => void run(() => deleteCirclePost(circleId, post.id))} />
      )}
      {confirm?.kind === 'remove-post' && (
        <Confirm text="Remove this post from the circle?" confirmLabel="Remove" busy={busy} onCancel={() => setConfirm(null)} onConfirm={() => void run(() => moderateCirclePost(circleId, post.id, 'remove'))} />
      )}

      {/* Comments */}
      <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2.5">
        <p className="text-xs font-semibold text-[var(--text-muted)] inline-flex items-center gap-1">
          <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
          {post.commentCount === 0 ? 'No comments yet' : `${post.commentCount} ${post.commentCount === 1 ? 'comment' : 'comments'}`}
        </p>
        {post.commentCount > 2 && !showAllComments && (
          <button type="button" onClick={() => setShowAllComments(true)} className="text-xs font-semibold text-[var(--accent-teal)] hover:underline">
            View all {post.commentCount} comments
          </button>
        )}
        {comments.length > 0 && (
          <ul className="space-y-2">
            {comments.map((c) => (
              <li key={c.id} className="rounded-xl bg-[var(--bg-canvas)] px-3 py-2 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <AuthorLine author={c.author} createdAt={c.createdAt} editedAt={c.editedAt} />
                  <ActionMenu label="Comment options" items={commentMenu(c)} />
                </div>
                {c.status === 'held' && <p className="text-[11px] text-amber-800">Only you can see this while it’s reviewed.</p>}
                {editingCommentId === c.id ? (
                  <div className="space-y-2">
                    <textarea
                      value={commentDraft}
                      onChange={(e) => setCommentDraft(e.target.value)}
                      maxLength={COMMENT_MAX_CHARS}
                      rows={2}
                      aria-label="Edit your comment"
                      className="gs-input w-full rounded-lg px-2.5 py-1.5 text-sm"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy || !commentDraft.trim()}
                        onClick={() => void run(() => updateCircleComment(circleId, post.id, c.id, commentDraft), () => setEditingCommentId(null))}
                        className="gs-btn-primary h-8 px-3 rounded-lg text-xs font-semibold disabled:opacity-60"
                      >
                        Save
                      </button>
                      <button type="button" onClick={() => setEditingCommentId(null)} className="gs-btn-outline h-8 px-3 rounded-lg text-xs font-semibold">
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-[var(--text-main)] whitespace-pre-wrap break-words">{c.body}</p>
                )}
                {confirm && 'commentId' in confirm && confirm.commentId === c.id && (
                  <Confirm
                    text={confirm.kind === 'delete-comment' ? 'Delete this comment?' : 'Remove this comment from the circle?'}
                    confirmLabel={confirm.kind === 'delete-comment' ? 'Delete' : 'Remove'}
                    busy={busy}
                    onCancel={() => setConfirm(null)}
                    onConfirm={() =>
                      void run(() =>
                        confirm.kind === 'delete-comment'
                          ? deleteCircleComment(circleId, post.id, c.id)
                          : moderateCircleComment(circleId, post.id, c.id, 'remove')
                      )
                    }
                  />
                )}
              </li>
            ))}
          </ul>
        )}

        {canWrite && post.status === 'visible' && (
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!newComment.trim()) return;
              void run(() => createCircleComment(circleId, post.id, newComment), () => {
                setNewComment('');
                setShowAllComments(true);
              });
            }}
          >
            <textarea
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              maxLength={COMMENT_MAX_CHARS}
              rows={1}
              placeholder="Write a comment…"
              aria-label="Write a comment"
              className="gs-input flex-1 min-h-[40px] rounded-xl px-3 py-2 text-sm resize-y"
            />
            <button
              type="submit"
              disabled={busy || !newComment.trim()}
              aria-label="Send comment"
              className="gs-btn-primary h-10 w-10 rounded-xl inline-flex items-center justify-center disabled:opacity-60"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Send className="w-4 h-4" aria-hidden="true" />}
            </button>
          </form>
        )}

        {error && (
          <p role="alert" className="text-xs rounded-lg bg-rose-50 border border-rose-200 text-rose-800 px-3 py-2">
            {error}
          </p>
        )}
      </div>
    </li>
  );
};

// ---------------------------------------------------------------------------------------------
// Feed
// ---------------------------------------------------------------------------------------------

/**
 * Circle feed (in-app only): members post updates and photos and comment on each other's posts.
 * Posting needs a verified ID and accepted community guidelines. Members can report posts,
 * comments and members.
 * Hosts can pin and remove posts / comments.
 */
export const CircleFeed: React.FC<CircleFeedProps> = ({ circleId, circleName, onBack, onOpenAccount, embedded = false }) => {
  const [feed, setFeed] = useState<CircleFeedData | null>(null);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const [agree, setAgree] = useState(false);
  const [accepting, setAccepting] = useState(false);

  const [body, setBody] = useState('');
  const [photo, setPhoto] = useState<{ path: string; previewUrl: string | null; name: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [posting, setPosting] = useState(false);
  const [composerError, setComposerError] = useState('');
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetchCircleFeed(circleId);
    setLoading(false);
    if (res.error || !res.data) {
      setError(res.error || 'Could not load the circle feed.');
      return;
    }
    setError('');
    setFeed(res.data);
    setPosts(res.data.posts);
  }, [circleId]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadMore = async () => {
    if (!feed?.nextCursor) return;
    setLoadingMore(true);
    const res = await fetchCircleFeed(circleId, feed.nextCursor);
    setLoadingMore(false);
    if (res.error || !res.data) {
      setNotice({ tone: 'error', text: res.error || 'Could not load older posts.' });
      return;
    }
    const seen = new Set(posts.map((p) => p.id));
    setPosts((prev) => [...prev, ...res.data!.posts.filter((p) => !seen.has(p.id))]);
    setFeed((f) => (f ? { ...f, nextCursor: res.data!.nextCursor } : f));
  };

  const applyMutation = (res: PostMutation) => {
    setPosts((prev) => {
      if (!res.post) return prev.filter((p) => p.id !== res.postId);
      const exists = prev.some((p) => p.id === res.postId);
      const next = exists ? prev.map((p) => (p.id === res.postId ? res.post! : p)) : [res.post, ...prev];
      // Pinned posts stay on top (newest pin first), the rest keep their order.
      return [...next.filter((p) => p.pinned), ...next.filter((p) => !p.pinned)];
    });
  };

  const accept = async () => {
    setAccepting(true);
    const res = await acceptCommunityGuidelines();
    setAccepting(false);
    if (res.error) {
      setNotice({ tone: 'error', text: res.error });
      return;
    }
    setFeed((f) =>
      f ? { ...f, me: { ...f.me, guidelinesAccepted: true, writeBlockedReason: f.me.writeBlockedReason === 'guidelines' ? null : f.me.writeBlockedReason } } : f
    );
  };

  const choosePhoto = async (file?: File) => {
    if (!file) return;
    setComposerError('');
    setUploading(true);
    const res = await uploadCirclePhoto(circleId, file);
    setUploading(false);
    if (res.error || !res.data) {
      setComposerError(res.error || 'Could not upload the photo.');
      return;
    }
    setPhoto({ path: res.data.photoPath, previewUrl: res.data.previewUrl, name: file.name });
  };

  const submitPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) {
      setComposerError('Please write something to share.');
      return;
    }
    setPosting(true);
    setComposerError('');
    const res = await createCirclePost(circleId, body, photo?.path);
    setPosting(false);
    if (res.error || !res.data) {
      setComposerError(res.error || 'Could not share your post.');
      return;
    }
    setBody('');
    setPhoto(null);
    applyMutation(res.data);
  };

  const canWrite = feed?.me.writeBlockedReason === null;
  const blockedReason = feed?.me.writeBlockedReason;

  return (
    <div className="space-y-4">
      {!embedded && (
        <>
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-teal)] hover:underline"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" /> All circles
      </button>

      <header className="gs-card rounded-2xl p-5 sm:p-6 space-y-1">
        <p className="text-xs font-mono font-semibold text-[var(--accent-amber)]">Circle feed · members only</p>
        <h2 className="font-display text-2xl font-bold text-[var(--text-main)]">{feed?.circle.name ?? circleName}</h2>
        <p className="text-sm text-[var(--text-muted)]">
          Posts are only visible to members of this circle. Children never get access.
          {feed?.me.canModerate ? ' You are the host: you can pin and remove posts.' : ''}
        </p>
      </header>
        </>
      )}

      {notice && (
        <p
          role={notice.tone === 'error' ? 'alert' : 'status'}
          className={`flex items-start justify-between gap-2 text-sm rounded-xl px-4 py-3 border ${
            notice.tone === 'error' ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {notice.text}
          <button type="button" aria-label="Dismiss" onClick={() => setNotice(null)} className="shrink-0">
            <X className="w-4 h-4" />
          </button>
        </p>
      )}

      {loading ? (
        <p className="text-sm text-[var(--text-muted)] inline-flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Loading posts…
        </p>
      ) : error ? (
        <p role="alert" className="gs-card rounded-2xl p-6 text-sm text-rose-800 bg-rose-50 border border-rose-200">
          {error}
        </p>
      ) : feed ? (
        <>
          {/* Guidelines gate / composer */}
          {blockedReason === 'guidelines' ? (
            <section className="gs-card rounded-2xl p-5 sm:p-6 space-y-3" aria-labelledby="guidelines-title">
              <h3 id="guidelines-title" className="font-display text-lg font-bold text-[var(--text-main)] inline-flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[var(--accent-teal)]" aria-hidden="true" /> Community guidelines
              </h3>
              <p className="text-sm text-[var(--text-muted)]">Please read these once before you post or comment.</p>
              <ul className="list-disc pl-5 space-y-1.5 text-sm text-[var(--text-main)]">
                {COMMUNITY_GUIDELINES.map((g) => (
                  <li key={g}>{g}</li>
                ))}
              </ul>
              <label className="flex items-start gap-2 text-sm text-[var(--text-main)]">
                <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5" />
                I’ll follow these guidelines. I understand posts that break them can be removed.
              </label>
              <button
                type="button"
                disabled={!agree || accepting}
                onClick={() => void accept()}
                className="gs-btn-primary min-h-[40px] px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {accepting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />} Accept and start posting
              </button>
            </section>
          ) : canWrite ? (
            <form onSubmit={submitPost} className="gs-card rounded-2xl p-4 sm:p-5 space-y-3" aria-label="Share with your circle">
              <label htmlFor="circle-post-body" className="sr-only">
                Share with your circle
              </label>
              <textarea
                id="circle-post-body"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                maxLength={POST_MAX_CHARS}
                rows={3}
                placeholder="Share an update, ask a question or suggest a meetup…"
                className="gs-input w-full rounded-xl px-3 py-2.5 text-sm"
              />
              {photo && (
                <div className="relative inline-block">
                  {photo.previewUrl ? (
                    <img src={photo.previewUrl} alt="Photo to attach" className="h-28 rounded-xl object-cover border border-[var(--border-subtle)]" />
                  ) : (
                    <span className="text-xs text-[var(--text-muted)]">{photo.name}</span>
                  )}
                  <button
                    type="button"
                    onClick={() => setPhoto(null)}
                    aria-label="Remove photo"
                    className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-slate-900 text-white inline-flex items-center justify-center"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <input
                    ref={photoInputRef}
                    id="circle-post-photo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(e) => {
                      void choosePhoto(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                  <label
                    htmlFor="circle-post-photo"
                    className={`gs-btn-outline min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      uploading ? 'opacity-60 pointer-events-none' : ''
                    }`}
                  >
                    {uploading ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <ImagePlus className="w-4 h-4" aria-hidden="true" />}
                    {photo ? 'Change photo' : 'Add photo'}
                  </label>
                  <span className="text-[11px] font-mono text-[var(--text-muted)]">
                    {body.length.toLocaleString('en-IN')}/{POST_MAX_CHARS.toLocaleString('en-IN')}
                  </span>
                </div>
                <button
                  type="submit"
                  disabled={posting || uploading || !body.trim()}
                  className="gs-btn-primary min-h-[38px] px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  {posting ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Send className="w-4 h-4" aria-hidden="true" />} Post
                </button>
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">Please don’t post photos showing a child’s face without their parent’s permission.</p>
              {composerError && (
                <p role="alert" className="text-xs rounded-lg bg-rose-50 border border-rose-200 text-rose-800 px-3 py-2">
                  {composerError}
                </p>
              )}
            </form>
          ) : (
            blockedReason && (
              <p className="text-sm rounded-xl bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3">
                {BLOCKED_NOTES[blockedReason] ?? 'Posting is not available right now.'}{' '}
                {blockedReason === 'verify_id' && onOpenAccount && (
                  <button type="button" onClick={onOpenAccount} className="font-semibold underline">
                    Verify your ID
                  </button>
                )}
              </p>
            )
          )}

          {posts.length === 0 ? (
            <div className="gs-card rounded-2xl p-6 text-sm text-[var(--text-muted)]">
              <p className="font-display font-bold text-lg text-[var(--text-main)]">No posts yet</p>
              <p>Be the first to say hello to the families in your circle.</p>
            </div>
          ) : (
            <ul className="space-y-3" aria-label="Circle posts">
              {posts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  circleId={circleId}
                  canWrite={canWrite}
                  canModerate={feed.me.canModerate}
                  onMutation={applyMutation}
                  onReport={setReportTarget}
                />
              ))}
            </ul>
          )}

          {feed.nextCursor && (
            <button
              type="button"
              disabled={loadingMore}
              onClick={() => void loadMore()}
              className="gs-btn-outline w-full min-h-[40px] rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              {loadingMore && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />} Load older posts
            </button>
          )}
        </>
      ) : null}

      {reportTarget && (
        <CircleFeedReportDialog
          circleId={circleId}
          target={reportTarget}
          onClose={() => setReportTarget(null)}
          onReported={({ held, alreadyReported }) => {
            const target = reportTarget;
            setReportTarget(null);
            setNotice({
              tone: 'success',
              text: alreadyReported
                ? 'You have already reported this. Our team will review it.'
                : held
                  ? 'Thank you. It’s hidden while our team reviews it.'
                  : 'Thank you. Our team will review your report.',
            });
            if (target.targetType === 'post') {
              setPosts((prev) =>
                held ? prev.filter((p) => p.id !== target.targetId) : prev.map((p) => (p.id === target.targetId ? { ...p, reportedByMe: true } : p))
              );
            } else if (target.targetType === 'comment') {
              setPosts((prev) =>
                prev.map((p) => {
                  if (!p.comments.some((c) => c.id === target.targetId)) return p;
                  const comments = held
                    ? p.comments.filter((c) => c.id !== target.targetId)
                    : p.comments.map((c) => (c.id === target.targetId ? { ...c, reportedByMe: true } : c));
                  return { ...p, comments, commentCount: comments.length };
                })
              );
            }
          }}
        />
      )}
    </div>
  );
};
