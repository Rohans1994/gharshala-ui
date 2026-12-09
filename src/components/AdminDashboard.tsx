import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Ban,
  Bell,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  FileCheck2,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Mail,
  MapPin,
  Palette,
  Phone,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  AdminActivityProviderRecord,
  AdminDashboardSnapshot,
  AdminNotificationPriority,
  AdminNotificationRole,
  AdminNotificationScope,
  AdminParentRecord,
  AdminSession,
  AdminTutorRecord,
  AdminTutorVerificationDoc,
  adminCreateNotification,
  adminDeleteNotification,
  adminSetEntityStatus,
  adminReviewActivityProviderDocument,
  adminReviewParentDocument,
  adminSetParentVerification,
  adminVerifyActivityProvider,
  adminVerifyTutor,
  fetchAdminDashboardSnapshot,
  fetchAdminVerificationDocFile,
} from '../lib/api/index.ts';
import {
  AdminDocPreviewPayload,
  AdminDocumentPreviewModal,
} from './AdminDocumentPreviewModal.tsx';
import { AdminCirclesSection } from './AdminCirclesSection.tsx';

interface AdminDashboardProps {
  session: AdminSession;
  onSignOut: () => void;
}

type AdminSection = 'overview' | 'parents' | 'tutors' | 'providers' | 'circles' | 'notifications';
type EntityFilterStatus = 'all' | 'active' | 'verified' | 'pending' | 'blocked' | 'deleted';

function formatShortDate(iso?: string | null): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Parent ID verification badge for the admin parent list. */
function renderParentVerificationStatus(status?: string | null) {
  const styles: Record<string, { label: string; className: string }> = {
    verified: { label: 'ID Verified', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    pending: { label: 'ID Pending Review', className: 'bg-amber-50 text-amber-800 border-amber-200' },
    rejected: { label: 'ID Rejected', className: 'bg-rose-50 text-rose-700 border-rose-200' },
  };
  const style = styles[status || ''];
  if (!style) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-muted)]">
        ID Not Verified
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-mono font-semibold ${style.className}`}>
      <ShieldCheck className="w-3 h-3" aria-hidden="true" />
      {style.label}
    </span>
  );
}

function renderModerationStatus(isBlocked: boolean, deletedAt?: string | null) {
  if (deletedAt) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-rose-700">
        <Trash2 className="w-3.5 h-3.5" />
        <span>Soft Deleted</span>
      </span>
    );
  }
  if (isBlocked) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-amber-700">
        <Ban className="w-3.5 h-3.5" />
        <span>Blocked</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-emerald-700">
      <CheckCircle2 className="w-3.5 h-3.5" />
      <span>Active</span>
    </span>
  );
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  session,
  onSignOut,
}) => {
  const [activeSection, setActiveSection] = useState<AdminSection>('overview');
  const [snapshot, setSnapshot] = useState<AdminDashboardSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Search & status filters per entity tab
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<EntityFilterStatus>('all');
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);

  // Action busy state & inline block reason / soft-delete confirm state
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [pendingModeration, setPendingModeration] = useState<{
    entityType: 'parent' | 'tutor' | 'activity_provider';
    entityId: string;
    entityLabel: string;
    action: 'block' | 'soft_delete';
  } | null>(null);
  const [blockReasonInput, setBlockReasonInput] = useState('');

  // Verification notes keyed by tutor/provider ID
  const [verificationNotes, setVerificationNotes] = useState<Record<string, string>>({});

  // Document preview modal state (same-origin Blob + ArrayBuffer — zero cross-origin iframes)
  const [docPreviewModal, setDocPreviewModal] = useState<AdminDocPreviewPayload | null>(
    null
  );
  const [loadingDocId, setLoadingDocId] = useState<string | null>(null);

  useEffect(() => {
    const activeBlobUrl = docPreviewModal?.blobUrl;
    return () => {
      if (activeBlobUrl) {
        URL.revokeObjectURL(activeBlobUrl);
      }
    };
  }, [docPreviewModal?.blobUrl]);

  // Notification Composer state
  const [notifRole, setNotifRole] = useState<AdminNotificationRole>('all');
  const [notifScope, setNotifScope] = useState<AdminNotificationScope>('all');
  const [notifTargetId, setNotifTargetId] = useState('');
  const [notifTargetSearch, setNotifTargetSearch] = useState('');
  const [notifPriority, setNotifPriority] = useState<AdminNotificationPriority>('info');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');
  const [sendingNotif, setSendingNotif] = useState(false);

  const loadSnapshot = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      const res = await fetchAdminDashboardSnapshot(session);
      if (res.snapshot) {
        setSnapshot(res.snapshot);
      } else if (res.error) {
        setFeedbackBanner({ type: 'error', text: res.error });
      }

      setLoading(false);
      setRefreshing(false);
    },
    [session]
  );

  useEffect(() => {
    loadSnapshot(false);
  }, [loadSnapshot]);

  const parents = snapshot?.parents || [];
  const tutors = snapshot?.tutors || [];
  const providers = snapshot?.activityProviders || [];
  const notifications = snapshot?.notifications || [];

  // Summary metrics
  const metrics = useMemo(() => {
    const totalKids = parents.reduce((sum, p) => sum + (p.kids?.length || 0), 0);
    const verifiedTutors = tutors.filter((t) => t.adminVerifiedCredentials).length;
    const pendingTutors = tutors.filter(
      (t) =>
        !t.adminVerifiedCredentials &&
        !t.deletedAt &&
        (t.verificationDocuments.length > 0 || t.hasPortalAccount)
    ).length;
    const verifiedProviders = providers.filter(
      (p) => p.verificationStatus === 'verified'
    ).length;
    const blockedTotal =
      parents.filter((p) => p.isBlocked && !p.deletedAt).length +
      tutors.filter((t) => t.isBlocked && !t.deletedAt).length +
      providers.filter((p) => p.isBlocked && !p.deletedAt).length;
    const deletedTotal =
      parents.filter((p) => Boolean(p.deletedAt)).length +
      tutors.filter((t) => Boolean(t.deletedAt)).length +
      providers.filter((p) => Boolean(p.deletedAt)).length;
    return {
      totalParents: parents.length,
      totalKids,
      totalTutors: tutors.length,
      verifiedTutors,
      pendingTutors,
      totalProviders: providers.length,
      verifiedProviders,
      blockedTotal,
      deletedTotal,
      notificationsCount: notifications.length,
    };
  }, [parents, tutors, providers, notifications]);

  // Filtered lists
  const filteredParents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return parents.filter((p) => {
      if (statusFilter === 'active' && (p.isBlocked || p.deletedAt)) return false;
      if (statusFilter === 'blocked' && (!p.isBlocked || p.deletedAt)) return false;
      if (statusFilter === 'deleted' && !p.deletedAt) return false;
      if (statusFilter === 'verified' && p.verificationStatus !== 'verified') return false;
      // "ID review" queue: parents who uploaded an ID that is waiting for an admin.
      if (statusFilter === 'pending' && (p.verificationStatus !== 'pending' || p.deletedAt)) return false;
      if (q) {
        const hay = [
          p.fullName,
          p.email,
          p.phone,
          p.neighbourhood,
          p.pincode,
          p.city,
          ...(p.kids || []).map((k) => `${k.name} ${k.currentClassLevel}`),
          ...(p.guardians || []).map((g) => g.name),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [parents, searchQuery, statusFilter]);

  const filteredTutors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tutors.filter((t) => {
      if (statusFilter === 'active' && (t.isBlocked || t.deletedAt)) return false;
      if (statusFilter === 'verified' && !t.adminVerifiedCredentials) return false;
      if (statusFilter === 'pending' && (t.adminVerifiedCredentials || t.deletedAt))
        return false;
      if (statusFilter === 'blocked' && (!t.isBlocked || t.deletedAt)) return false;
      if (statusFilter === 'deleted' && !t.deletedAt) return false;
      if (q) {
        const hay = [
          t.fullName,
          t.email,
          t.phone,
          t.qualification,
          t.area,
          t.pincode,
          t.tutorKey,
          ...(t.subjects || []),
          ...(t.levels || []),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tutors, searchQuery, statusFilter]);

  const filteredProviders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return providers.filter((p) => {
      if (statusFilter === 'active' && (p.isBlocked || p.deletedAt)) return false;
      if (statusFilter === 'verified' && p.verificationStatus !== 'verified')
        return false;
      if (
        statusFilter === 'pending' &&
        (p.verificationStatus === 'verified' || p.deletedAt)
      )
        return false;
      if (statusFilter === 'blocked' && (!p.isBlocked || p.deletedAt)) return false;
      if (statusFilter === 'deleted' && !p.deletedAt) return false;
      if (q) {
        const hay = [
          p.businessName,
          p.ownerName,
          p.offeringTitle,
          p.categoryName,
          p.email,
          p.phone,
          p.area,
          p.pincode,
          p.providerKey,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [providers, searchQuery, statusFilter]);

  // Recipient options for targeted notifications
  const specificRecipientOptions = useMemo(() => {
    const q = notifTargetSearch.trim().toLowerCase();
    let list: { id: string; label: string; sublabel: string }[] = [];
    if (notifRole === 'parent') {
      list = parents.map((p) => ({
        id: p.id,
        label: p.fullName,
        sublabel: `${p.email}${p.neighbourhood ? ` · ${p.neighbourhood}` : ''}`,
      }));
    } else if (notifRole === 'tutor') {
      list = tutors.map((t) => ({
        id: t.accountId || t.tutorKey,
        label: t.fullName,
        sublabel: `${t.email || t.tutorKey}${t.area ? ` · ${t.area}` : ''}`,
      }));
    } else if (notifRole === 'activity_provider') {
      list = providers.map((p) => ({
        id: p.id,
        label: p.businessName,
        sublabel: `${p.email || p.providerKey}${p.area ? ` · ${p.area}` : ''}`,
      }));
    }
    if (!q) return list;
    return list.filter(
      (item) =>
        item.label.toLowerCase().includes(q) || item.sublabel.toLowerCase().includes(q)
    );
  }, [notifRole, parents, tutors, providers, notifTargetSearch]);

  const switchSection = (next: AdminSection) => {
    setActiveSection(next);
    setSearchQuery('');
    setStatusFilter('all');
    setExpandedRowId(null);
    setPendingModeration(null);
  };

  const openDirectNotificationForEntity = (
    role: 'parent' | 'tutor' | 'activity_provider',
    entityId: string,
    entityName: string
  ) => {
    setNotifRole(role);
    setNotifScope('specific');
    setNotifTargetId(entityId);
    setNotifTargetSearch('');
    setNotifTitle('');
    setNotifMessage('');
    setActiveSection('notifications');
    setFeedbackBanner({
      type: 'success',
      text: `Ready to send a direct notification to ${entityName}.`,
    });
  };

  const executeEntityStatusAction = async (
    entityType: 'parent' | 'tutor' | 'activity_provider',
    entityId: string,
    entityLabel: string,
    action: 'block' | 'unblock' | 'soft_delete' | 'restore',
    reason?: string
  ) => {
    const key = `${entityType}:${entityId}:${action}`;
    setBusyKey(key);
    setFeedbackBanner(null);

    const res = await adminSetEntityStatus(session, {
      entityType,
      entityId,
      action,
      reason,
    });
    setBusyKey(null);
    setPendingModeration(null);
    setBlockReasonInput('');

    if (!res.ok) {
      setFeedbackBanner({
        type: 'error',
        text: res.error || 'Could not update account status.',
      });
      return;
    }

    const actionWord =
      action === 'block'
        ? 'blocked'
        : action === 'unblock'
          ? 'unblocked'
          : action === 'soft_delete'
            ? 'soft deleted'
            : 'restored';
    setFeedbackBanner({
      type: 'success',
      text: `${entityLabel} has been ${actionWord}.`,
    });
    await loadSnapshot(true);
  };

  const handleToggleTutorVerification = async (
    tutor: AdminTutorRecord,
    verified: boolean,
    doc?: AdminTutorVerificationDoc,
    docStatus?: 'verified' | 'rejected'
  ) => {
    const key = `verify-tutor:${tutor.tutorKey}:${doc?.id || 'all'}`;
    setBusyKey(key);
    setFeedbackBanner(null);

    const notes = verificationNotes[tutor.tutorKey] || '';
    const res = await adminVerifyTutor(session, {
      tutorAccountId: tutor.accountId || null,
      tutorKey: tutor.tutorKey,
      verified,
      notes,
      documentId: doc?.id || null,
      documentStatus: docStatus || null,
    });

    setBusyKey(null);
    if (!res.ok) {
      setFeedbackBanner({
        type: 'error',
        text: res.error || 'Failed to update tutor certification verification.',
      });
      return;
    }

    setFeedbackBanner({
      type: 'success',
      text: verified
        ? `${tutor.fullName} is now marked Verified — the verified tick is live on Parent Dashboard tutor cards.`
        : `Verification revoked for ${tutor.fullName}.`,
    });
    await loadSnapshot(true);
  };

  // ---- Parent ID verification ------------------------------------------------------------
  const parentNotesKey = (parentId: string) => `parent:${parentId}`;

  const handleReviewParentDocument = async (
    parent: AdminParentRecord,
    doc: AdminTutorVerificationDoc,
    status: 'verified' | 'rejected'
  ) => {
    setBusyKey(`review-parent-doc:${doc.id}`);
    setFeedbackBanner(null);
    const notes = verificationNotes[parentNotesKey(parent.id)] ?? parent.verificationNotes ?? '';
    const res = await adminReviewParentDocument(session, {
      parentId: parent.id,
      documentId: doc.id,
      status,
      notes,
    });
    setBusyKey(null);
    if (!res.ok) {
      setFeedbackBanner({ type: 'error', text: res.error || 'Failed to review the parent ID document.' });
      return;
    }
    setFeedbackBanner({
      type: 'success',
      text:
        status === 'verified'
          ? `${parent.fullName}'s ID approved — the parent account is now verified.`
          : `${parent.fullName}'s ID rejected. The parent can upload a replacement.`,
    });
    await loadSnapshot(true);
  };

  const handleToggleParentVerification = async (parent: AdminParentRecord, verified: boolean) => {
    setBusyKey(`verify-parent:${parent.id}`);
    setFeedbackBanner(null);
    const notes = verificationNotes[parentNotesKey(parent.id)] ?? parent.verificationNotes ?? '';
    const res = await adminSetParentVerification(session, { parentId: parent.id, verified, notes });
    setBusyKey(null);
    if (!res.ok) {
      setFeedbackBanner({ type: 'error', text: res.error || 'Failed to update parent verification.' });
      return;
    }
    setFeedbackBanner({
      type: 'success',
      text: verified ? `${parent.fullName} is now a verified parent.` : `Verification removed for ${parent.fullName}.`,
    });
    await loadSnapshot(true);
  };

  const handleToggleProviderVerification = async (
    provider: AdminActivityProviderRecord,
    verified: boolean
  ) => {
    const key = `verify-provider:${provider.id}`;
    setBusyKey(key);
    setFeedbackBanner(null);

    const notes = verificationNotes[provider.id] ?? provider.certificationNotes ?? '';
    const res = await adminVerifyActivityProvider(session, {
      providerId: provider.id,
      providerKey: provider.providerKey,
      verified,
      notes,
    });

    setBusyKey(null);
    if (!res.ok) {
      setFeedbackBanner({
        type: 'error',
        text: res.error || 'Failed to update activity provider verification.',
      });
      return;
    }

    setFeedbackBanner({
      type: 'success',
      text: verified
        ? `${provider.businessName} is now marked Verified — the verified tick is live on Parent Dashboard activity cards.`
        : `Verification removed for ${provider.businessName}.`,
    });
    await loadSnapshot(true);
  };

  const handleReviewProviderDocument = async (
    provider: AdminActivityProviderRecord,
    doc: AdminTutorVerificationDoc,
    status: 'verified' | 'rejected'
  ) => {
    setBusyKey(`review-provider-doc:${doc.id}`);
    setFeedbackBanner(null);

    const notes = verificationNotes[provider.id] ?? provider.certificationNotes ?? '';
    const res = await adminReviewActivityProviderDocument(session, {
      providerId: provider.id,
      documentId: doc.id,
      status,
      notes,
    });

    setBusyKey(null);
    if (!res.ok) {
      setFeedbackBanner({
        type: 'error',
        text: res.error || 'Failed to review the activity provider document.',
      });
      return;
    }

    setFeedbackBanner({
      type: 'success',
      text:
        status === 'verified'
          ? `${provider.businessName}'s ID document approved — the verified tick is live on Parent Dashboard activity cards.`
          : `${provider.businessName}'s ID document rejected. The provider can upload a replacement.`,
    });
    await loadSnapshot(true);
  };

  const handlePreviewTutorDocument = async (doc: AdminTutorVerificationDoc) => {
    setLoadingDocId(doc.id);
    setFeedbackBanner(null);
    const res = await fetchAdminVerificationDocFile(session, doc.id);
    setLoadingDocId(null);

    if (res.error || !res.blobUrl || !res.arrayBuffer) {
      setFeedbackBanner({
        type: 'error',
        text:
          res.error ||
          'Could not load document file for preview. Ensure Supabase service role is configured.',
      });
      return;
    }

    setDocPreviewModal({
      fileName: res.fileName || doc.fileName,
      mimeType: res.mimeType || doc.mimeType,
      blobUrl: res.blobUrl,
      arrayBuffer: res.arrayBuffer,
    });
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackBanner(null);

    if (!notifTitle.trim() || !notifMessage.trim()) {
      setFeedbackBanner({
        type: 'error',
        text: 'Please enter both a notification title and message.',
      });
      return;
    }

    const effectiveScope: AdminNotificationScope =
      notifRole === 'all' ? 'all' : notifScope;

    if (effectiveScope === 'specific' && !notifTargetId) {
      setFeedbackBanner({
        type: 'error',
        text: 'Please select a specific recipient before sending.',
      });
      return;
    }

    const chosenTarget = specificRecipientOptions.find((o) => o.id === notifTargetId);
    setSendingNotif(true);
    const res = await adminCreateNotification(session, {
      recipientRole: notifRole,
      targetScope: effectiveScope,
      targetEntityId: effectiveScope === 'specific' ? notifTargetId : null,
      targetEntityLabel:
        effectiveScope === 'specific'
          ? chosenTarget?.label || notifTargetId
          : null,
      title: notifTitle.trim(),
      message: notifMessage.trim(),
      priority: notifPriority,
    });
    setSendingNotif(false);

    if (res.error || !res.notification) {
      setFeedbackBanner({
        type: 'error',
        text: res.error || 'Could not publish notification.',
      });
      return;
    }

    setNotifTitle('');
    setNotifMessage('');
    setFeedbackBanner({
      type: 'success',
      text: 'Notification published and delivered to target dashboard(s).',
    });
    await loadSnapshot(true);
  };

  const handleDeleteNotification = async (notifId: string) => {
    setBusyKey(`del-notif:${notifId}`);
    const res = await adminDeleteNotification(session, notifId);
    setBusyKey(null);
    if (!res.ok) {
      setFeedbackBanner({
        type: 'error',
        text: res.error || 'Could not remove notification.',
      });
      return;
    }
    setFeedbackBanner({ type: 'success', text: 'Notification removed.' });
    await loadSnapshot(true);
  };

  const navItems: {
    id: AdminSection;
    label: string;
    count?: number;
    icon: React.FC<{ className?: string }>;
  }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'parents', label: 'Parents & Families', count: metrics.totalParents, icon: Users },
    { id: 'tutors', label: 'Tutors & Certifications', count: metrics.totalTutors, icon: GraduationCap },
    { id: 'providers', label: 'Activity Providers', count: metrics.totalProviders, icon: Palette },
    { id: 'circles', label: 'Neighbourhood Circles', icon: MapPin },
    { id: 'notifications', label: 'Notifications', count: metrics.notificationsCount, icon: Bell },
  ];

  return (
    <div className="min-h-[calc(100vh-72px)] bg-[var(--bg-canvas)]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* Left Navigation Sidebar */}
          <aside className="w-full lg:w-64 shrink-0 lg:sticky lg:top-24 space-y-4">
            <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3">
              <div className="flex items-center gap-2.5 pb-3 border-b border-[var(--border-subtle)]">
                <div className="w-9 h-9 rounded-xl bg-[var(--accent-teal)] text-white flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[var(--text-main)] truncate">
                    {session.fullName}
                  </p>
                  <p className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                    {session.role === 'super_admin' ? 'Super Admin' : 'Admin'} · {session.email}
                  </p>
                </div>
              </div>

              <nav aria-label="Admin sections" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1.5">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => switchSection(item.id)}
                      className={`w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[var(--accent-teal)] text-white'
                          : 'text-[var(--text-main)] hover:bg-[var(--bg-canvas)]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {typeof item.count === 'number' && (
                        <span
                          className={`font-mono tabular-nums text-[11px] ${
                            isActive ? 'text-white/90' : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {item.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => loadSnapshot(true)}
                  disabled={refreshing}
                  className="flex-1 min-h-[36px] px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent-teal)] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                  <span>{refreshing ? 'Syncing' : 'Refresh'}</span>
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            </div>
          </aside>

          {/* Main Admin Workspace */}
          <main className="flex-1 min-w-0 w-full space-y-5">
            {/* Contextual Top Header */}
            <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-mono font-semibold text-[var(--accent-teal)] uppercase tracking-wider">
                  GharShalaHub Admin Console
                  {' · Live'}
                </p>
                <h1 className="font-display text-xl sm:text-2xl font-bold text-[var(--text-main)] mt-0.5">
                  {activeSection === 'overview' && 'Platform Overview & Verification Queue'}
                  {activeSection === 'parents' && 'Parents, Kids, Guardians & NIOS Levels'}
                  {activeSection === 'tutors' && 'Tutors & Certification Verification'}
                  {activeSection === 'providers' && 'Activity Providers & Listing Verification'}
                  {activeSection === 'circles' && 'Neighbourhood Circles'}
                  {activeSection === 'notifications' && 'Admin Notifications Center'}
                </h1>
              </div>
              <button
                type="button"
                onClick={() => switchSection('notifications')}
                className="gs-btn-primary min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send Notification</span>
              </button>
            </div>

            {feedbackBanner && (
              <div
                role="status"
                className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 text-xs sm:text-sm ${
                  feedbackBanner.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                <span>{feedbackBanner.text}</span>
                <button
                  type="button"
                  onClick={() => setFeedbackBanner(null)}
                  aria-label="Dismiss message"
                  className="shrink-0 opacity-70 hover:opacity-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Inline Moderation Confirmation Bar */}
            {pendingModeration && (
              <div className="rounded-2xl bg-amber-50/70 border border-amber-300 p-4 sm:p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-bold text-[var(--text-main)]">
                        {pendingModeration.action === 'block'
                          ? `Block ${pendingModeration.entityLabel}?`
                          : `Soft Delete ${pendingModeration.entityLabel}?`}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">
                        {pendingModeration.action === 'block'
                          ? 'Blocking immediately disables portal sign-in and hides tutor/activity listings from Parent Dashboards until unblocked.'
                          : 'Soft deleting hides this account from active public directories and blocks login while preserving all database records so you can restore it later.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingModeration(null);
                      setBlockReasonInput('');
                    }}
                    className="text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {pendingModeration.action === 'block' && (
                  <input
                    type="text"
                    value={blockReasonInput}
                    onChange={(e) => setBlockReasonInput(e.target.value)}
                    placeholder="Optional reason shown to user on login (e.g. Pending document re-verification)"
                    className="w-full min-h-[40px] px-3.5 rounded-xl bg-white border border-amber-300 text-xs sm:text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                  />
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() =>
                      executeEntityStatusAction(
                        pendingModeration.entityType,
                        pendingModeration.entityId,
                        pendingModeration.entityLabel,
                        pendingModeration.action,
                        blockReasonInput.trim() || undefined
                      )
                    }
                    className="min-h-[38px] px-4 py-1.5 rounded-xl bg-rose-700 text-white text-xs font-semibold hover:bg-rose-800 cursor-pointer disabled:opacity-60"
                  >
                    {pendingModeration.action === 'block'
                      ? 'Confirm Block'
                      : 'Confirm Soft Delete'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingModeration(null);
                      setBlockReasonInput('');
                    }}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl bg-white border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-main)] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 h-28 animate-pulse"
                  />
                ))}
              </div>
            ) : (
              <>
                {/* ========================================================= */}
                {/* SECTION 1: OVERVIEW                                       */}
                {/* ========================================================= */}
                {activeSection === 'overview' && (
                  <div className="space-y-6">
                    {/* KPI Strip */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                      <button
                        type="button"
                        onClick={() => switchSection('parents')}
                        className="text-left rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent-teal)] p-5 space-y-1.5 transition-colors cursor-pointer"
                      >
                        <p className="text-xs font-medium text-[var(--text-muted)]">
                          Registered Parents
                        </p>
                        <p className="font-mono tabular-nums text-3xl font-bold text-[var(--text-main)]">
                          {metrics.totalParents}
                        </p>
                        <p className="text-xs font-mono text-[var(--accent-teal)]">
                          {metrics.totalKids} enrolled kid{metrics.totalKids === 1 ? '' : 's'}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => switchSection('tutors')}
                        className="text-left rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent-teal)] p-5 space-y-1.5 transition-colors cursor-pointer"
                      >
                        <p className="text-xs font-medium text-[var(--text-muted)]">
                          NIOS Tutors
                        </p>
                        <p className="font-mono tabular-nums text-3xl font-bold text-[var(--text-main)]">
                          {metrics.totalTutors}
                        </p>
                        <p className="text-xs font-mono text-emerald-700">
                          {metrics.verifiedTutors} verified · {metrics.pendingTutors} pending
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => switchSection('providers')}
                        className="text-left rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent-teal)] p-5 space-y-1.5 transition-colors cursor-pointer"
                      >
                        <p className="text-xs font-medium text-[var(--text-muted)]">
                          Activity Providers
                        </p>
                        <p className="font-mono tabular-nums text-3xl font-bold text-[var(--text-main)]">
                          {metrics.totalProviders}
                        </p>
                        <p className="text-xs font-mono text-emerald-700">
                          {metrics.verifiedProviders} verified listings
                        </p>
                      </button>

                      <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-1.5">
                        <p className="text-xs font-medium text-[var(--text-muted)]">
                          Moderation &amp; Alerts
                        </p>
                        <p className="font-mono tabular-nums text-3xl font-bold text-[var(--text-main)]">
                          {metrics.notificationsCount}
                        </p>
                        <p className="text-xs font-mono text-[var(--text-muted)]">
                          {metrics.blockedTotal} blocked · {metrics.deletedTotal} soft deleted
                        </p>
                      </div>
                    </div>

                    {/* Verification Queues */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                      <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <h2 className="font-display text-base font-bold text-[var(--text-main)]">
                              Tutor Certification Queue
                            </h2>
                            <p className="text-xs text-[var(--text-muted)]">
                              Review uploaded degrees &amp; IDs to grant the Parent Dashboard Verified tick
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              switchSection('tutors');
                              setStatusFilter('pending');
                            }}
                            className="text-xs font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer shrink-0"
                          >
                            View all
                          </button>
                        </div>

                        <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
                          {tutors
                            .filter((t) => !t.adminVerifiedCredentials && !t.deletedAt)
                            .slice(0, 5)
                            .map((t) => (
                              <div
                                key={t.id}
                                className="py-3 flex items-center justify-between gap-3"
                              >
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-[var(--text-main)] truncate">
                                    {t.fullName}
                                  </p>
                                  <p className="text-xs font-mono text-[var(--text-muted)] truncate">
                                    {t.verificationDocuments.length} doc
                                    {t.verificationDocuments.length === 1 ? '' : 's'} ·{' '}
                                    {t.area || 'Mumbai'} · {t.levels.join(', ') || 'NIOS'}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveSection('tutors');
                                    setExpandedRowId(t.id);
                                  }}
                                  className="min-h-[34px] px-3 py-1 rounded-lg border border-[var(--border-subtle)] text-xs font-semibold text-[var(--accent-teal)] hover:border-[var(--accent-teal)] shrink-0 cursor-pointer"
                                >
                                  Inspect
                                </button>
                              </div>
                            ))}
                          {tutors.filter((t) => !t.adminVerifiedCredentials && !t.deletedAt)
                            .length === 0 && (
                            <p className="py-6 text-xs text-[var(--text-muted)] text-center">
                              All active tutors have been verified.
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <h2 className="font-display text-base font-bold text-[var(--text-main)]">
                              Activity Provider Verification Queue
                            </h2>
                            <p className="text-xs text-[var(--text-muted)]">
                              Verify studios &amp; academies to show the Verified tick on activity cards
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              switchSection('providers');
                              setStatusFilter('pending');
                            }}
                            className="text-xs font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer shrink-0"
                          >
                            View all
                          </button>
                        </div>

                        <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
                          {providers
                            .filter((p) => p.verificationStatus !== 'verified' && !p.deletedAt)
                            .slice(0, 5)
                            .map((p) => (
                              <div
                                key={p.id}
                                className="py-3 flex items-center justify-between gap-3"
                              >
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-[var(--text-main)] truncate">
                                    {p.businessName}
                                  </p>
                                  <p className="text-xs font-mono text-[var(--text-muted)] truncate">
                                    {p.categoryName} · {p.area || 'Mumbai'} ·{' '}
                                    {p.accountClaimed ? 'Portal Claimed' : 'Directory'}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveSection('providers');
                                    setExpandedRowId(p.id);
                                  }}
                                  className="min-h-[34px] px-3 py-1 rounded-lg border border-[var(--border-subtle)] text-xs font-semibold text-[var(--accent-teal)] hover:border-[var(--accent-teal)] shrink-0 cursor-pointer"
                                >
                                  Inspect
                                </button>
                              </div>
                            ))}
                          {providers.filter(
                            (p) => p.verificationStatus !== 'verified' && !p.deletedAt
                          ).length === 0 && (
                            <p className="py-6 text-xs text-[var(--text-muted)] text-center">
                              All active activity providers are verified.
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* ========================================================= */}
                {/* SECTION 2: PARENTS & FAMILIES                             */}
                {/* ========================================================= */}
                {activeSection === 'parents' && (
                  <div className="space-y-4">
                    {/* Search & Filter Bar */}
                    <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 flex flex-col md:flex-row gap-3">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search by parent name, email, phone, locality, PIN, kid name, or guardian..."
                          className="w-full min-h-[40px] pl-10 pr-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            { id: 'all', label: 'All' },
                            { id: 'active', label: 'Active' },
                            { id: 'pending', label: 'ID Review Pending' },
                            { id: 'verified', label: 'ID Verified' },
                            { id: 'blocked', label: 'Blocked' },
                            { id: 'deleted', label: 'Soft Deleted' },
                          ] as { id: EntityFilterStatus; label: string }[]
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setStatusFilter(f.id)}
                            className={`min-h-[38px] px-3 py-1 rounded-xl text-xs font-semibold border cursor-pointer ${
                              statusFilter === f.id
                                ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                                : 'bg-[var(--bg-canvas)] text-[var(--text-main)] border-[var(--border-subtle)]'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {filteredParents.length === 0 ? (
                      <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-10 text-center space-y-2">
                        <p className="font-display text-base font-bold text-[var(--text-main)]">
                          No parent accounts match this filter
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          Try clearing your search or switching the status filter.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {filteredParents.map((parent) => {
                          const isOpen = expandedRowId === parent.id;
                          return (
                            <article
                              key={parent.id}
                              className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden"
                            >
                              <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                <div className="space-y-1 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2 text-xs">
                                    {renderModerationStatus(parent.isBlocked, parent.deletedAt)}
                                    {renderParentVerificationStatus(parent.verificationStatus)}
                                    <span className="text-[var(--text-muted)]">·</span>
                                    <span className="font-mono tabular-nums text-[var(--text-muted)]">
                                      {parent.kids.length} kid{parent.kids.length === 1 ? '' : 's'}
                                    </span>
                                    <span className="text-[var(--text-muted)]">·</span>
                                    <span className="font-mono tabular-nums text-[var(--text-muted)]">
                                      {parent.guardians.length} guardian
                                      {parent.guardians.length === 1 ? '' : 's'}
                                    </span>
                                    <span className="text-[var(--text-muted)]">·</span>
                                    <span className="font-mono tabular-nums text-[var(--text-muted)]">
                                      Joined {formatShortDate(parent.createdAt)}
                                    </span>
                                  </div>

                                  <h3 className="font-display text-base sm:text-lg font-bold text-[var(--text-main)]">
                                    {parent.fullName}
                                  </h3>

                                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-muted)] font-mono">
                                    <span className="inline-flex items-center gap-1">
                                      <Mail className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                                      <span>{parent.email}</span>
                                    </span>
                                    {parent.phone && (
                                      <span className="inline-flex items-center gap-1">
                                        <Phone className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                                        <span>{parent.phone}</span>
                                      </span>
                                    )}
                                    {(parent.neighbourhood || parent.pincode) && (
                                      <span className="inline-flex items-center gap-1">
                                        <MapPin className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                                        <span>
                                          {[parent.neighbourhood, parent.city, parent.pincode]
                                            .filter(Boolean)
                                            .join(', ')}
                                        </span>
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedRowId(isOpen ? null : parent.id)
                                    }
                                    className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-semibold text-[var(--text-main)] inline-flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <span>{isOpen ? 'Hide Details' : 'Full Family Details'}</span>
                                    {isOpen ? (
                                      <ChevronUp className="w-3.5 h-3.5" />
                                    ) : (
                                      <ChevronDown className="w-3.5 h-3.5" />
                                    )}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      openDirectNotificationForEntity(
                                        'parent',
                                        parent.id,
                                        parent.fullName
                                      )
                                    }
                                    className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold text-[var(--accent-teal)] hover:border-[var(--accent-teal)] inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Bell className="w-3.5 h-3.5" />
                                    <span>Notify</span>
                                  </button>

                                  {!parent.deletedAt &&
                                    (parent.isBlocked ? (
                                      <button
                                        type="button"
                                        disabled={busyKey !== null}
                                        onClick={() =>
                                          executeEntityStatusAction(
                                            'parent',
                                            parent.id,
                                            parent.fullName,
                                            'unblock'
                                          )
                                        }
                                        className="min-h-[36px] px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-800 inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <UserCheck className="w-3.5 h-3.5" />
                                        <span>Unblock</span>
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setPendingModeration({
                                            entityType: 'parent',
                                            entityId: parent.id,
                                            entityLabel: parent.fullName,
                                            action: 'block',
                                          })
                                        }
                                        className="min-h-[36px] px-3 py-1.5 rounded-xl border border-amber-200 bg-amber-50 text-xs font-semibold text-amber-800 inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <Ban className="w-3.5 h-3.5" />
                                        <span>Block</span>
                                      </button>
                                    ))}

                                  {parent.deletedAt ? (
                                    <button
                                      type="button"
                                      disabled={busyKey !== null}
                                      onClick={() =>
                                        executeEntityStatusAction(
                                          'parent',
                                          parent.id,
                                          parent.fullName,
                                          'restore'
                                        )
                                      }
                                      className="min-h-[36px] px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-800 inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" />
                                      <span>Restore</span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPendingModeration({
                                          entityType: 'parent',
                                          entityId: parent.id,
                                          entityLabel: parent.fullName,
                                          action: 'soft_delete',
                                        })
                                      }
                                      className="min-h-[36px] px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-800 inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>Soft Delete</span>
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* Expanded Full Parent, Kids, Guardians, Timetables View */}
                              {isOpen && (
                                <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/45 p-4 sm:p-6 space-y-5">
                                  {/* Account & Address Summary */}
                                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                                    <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-1">
                                      <p className="font-mono uppercase text-[11px] text-[var(--text-muted)]">
                                        Address &amp; Language
                                      </p>
                                      <p className="font-semibold text-[var(--text-main)]">
                                        {parent.addressLine || 'No street address on file'}
                                      </p>
                                      <p className="text-[var(--text-muted)]">
                                        {[parent.neighbourhood, parent.city, parent.state, parent.pincode]
                                          .filter(Boolean)
                                          .join(', ') || 'Mumbai, Maharashtra'}
                                      </p>
                                      <p className="font-mono text-[11px] text-[var(--accent-teal)]">
                                        Preferred Language: {(parent.preferredLanguage || 'en').toUpperCase()}
                                      </p>
                                    </div>

                                    <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-1">
                                      <p className="font-mono uppercase text-[11px] text-[var(--text-muted)]">
                                        Platform Activity
                                      </p>
                                      <p className="font-mono tabular-nums font-semibold text-[var(--text-main)]">
                                        Tutor Bookings: {parent.tutorBookingsCount}
                                      </p>
                                      <p className="font-mono tabular-nums font-semibold text-[var(--text-main)]">
                                        Activity Bookings: {parent.activityBookingsCount}
                                      </p>
                                      <p className="font-mono tabular-nums text-[var(--text-muted)]">
                                        Timetables Built: {parent.timetables.length}
                                      </p>
                                    </div>

                                    <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-1">
                                      <p className="font-mono uppercase text-[11px] text-[var(--text-muted)]">
                                        Account Status Notes
                                      </p>
                                      <p className="font-semibold text-[var(--text-main)]">
                                        {parent.deletedAt
                                          ? `Soft deleted on ${formatShortDate(parent.deletedAt)}`
                                          : parent.isBlocked
                                            ? `Blocked on ${formatShortDate(parent.blockedAt)}`
                                            : 'Active account in good standing'}
                                      </p>
                                      {parent.blockedReason && (
                                        <p className="text-amber-800">
                                          Reason: {parent.blockedReason}
                                        </p>
                                      )}
                                    </div>
                                  </div>

                                  {/* Identity Verification (Government ID) */}
                                  <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3">
                                    <div>
                                      <h4 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-1.5">
                                        <BadgeCheck className="w-4 h-4 text-[var(--accent-teal)]" />
                                        <span>Parent Identity Verification</span>
                                      </h4>
                                      <p className="text-xs text-[var(--text-muted)]">
                                        Approving the Government ID marks this parent verified, so they can join neighbourhood circles and meetups.
                                      </p>
                                    </div>

                                    {(parent.verificationDocuments || []).length === 0 ? (
                                      <p className="text-xs text-[var(--text-muted)] bg-[var(--bg-canvas)] rounded-xl p-3 border border-[var(--border-subtle)]">
                                        No government ID document has been uploaded by this parent yet. You can still verify or revoke manually below.
                                      </p>
                                    ) : (
                                      <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
                                        {(parent.verificationDocuments || []).map((doc) => (
                                          <div
                                            key={doc.id}
                                            className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                                          >
                                            <div className="space-y-0.5 min-w-0">
                                              <p className="font-bold text-[var(--text-main)]">
                                                {`Government ID Proof${doc.documentSubtype ? ` (${doc.documentSubtype})` : ''}`}
                                              </p>
                                              <p className="font-mono text-[var(--text-muted)] truncate">
                                                {doc.fileName} · {formatFileSize(doc.fileSizeBytes)} · Uploaded {formatShortDate(doc.uploadedAt)}
                                              </p>
                                              <p className="font-mono text-[11px]">
                                                Status:{' '}
                                                <strong
                                                  className={
                                                    doc.verificationStatus === 'verified'
                                                      ? 'text-emerald-700'
                                                      : doc.verificationStatus === 'rejected'
                                                        ? 'text-rose-700'
                                                        : 'text-amber-700'
                                                  }
                                                >
                                                  {doc.verificationStatus}
                                                </strong>
                                                {doc.reviewerNotes ? ` · ${doc.reviewerNotes}` : ''}
                                              </p>
                                            </div>
                                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                                              <button
                                                type="button"
                                                disabled={loadingDocId === doc.id}
                                                onClick={() => handlePreviewTutorDocument(doc)}
                                                className="min-h-[34px] px-3 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent-teal)] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                              >
                                                <ExternalLink className="w-3.5 h-3.5" />
                                                <span>{loadingDocId === doc.id ? 'Loading...' : 'Preview File'}</span>
                                              </button>
                                              <button
                                                type="button"
                                                disabled={busyKey !== null}
                                                onClick={() => handleReviewParentDocument(parent, doc, 'verified')}
                                                className="min-h-[34px] px-3 py-1 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                              >
                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                <span>Approve</span>
                                              </button>
                                              <button
                                                type="button"
                                                disabled={busyKey !== null}
                                                onClick={() => handleReviewParentDocument(parent, doc, 'rejected')}
                                                className="min-h-[34px] px-3 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-800 text-xs font-semibold hover:bg-rose-100 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                              >
                                                <XCircle className="w-3.5 h-3.5" />
                                                <span>Reject</span>
                                              </button>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    )}

                                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                                      <input
                                        type="text"
                                        value={verificationNotes[parentNotesKey(parent.id)] ?? parent.verificationNotes ?? ''}
                                        onChange={(e) =>
                                          setVerificationNotes((prev) => ({
                                            ...prev,
                                            [parentNotesKey(parent.id)]: e.target.value,
                                          }))
                                        }
                                        placeholder="Optional note shown to the parent if rejected (e.g. Photo is blurred, please re-upload)"
                                        aria-label={`Verification note for ${parent.fullName}`}
                                        className="flex-1 min-h-[38px] px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                                      />
                                      {parent.verificationStatus === 'verified' ? (
                                        <button
                                          type="button"
                                          disabled={busyKey !== null}
                                          onClick={() => handleToggleParentVerification(parent, false)}
                                          className="min-h-[38px] px-4 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-800 hover:bg-rose-100 inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                                        >
                                          <XCircle className="w-4 h-4" />
                                          <span>Revoke Verification</span>
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          disabled={busyKey !== null}
                                          onClick={() => handleToggleParentVerification(parent, true)}
                                          className="min-h-[38px] px-4 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                                        >
                                          <BadgeCheck className="w-4 h-4" />
                                          <span>Mark Parent Verified</span>
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  {/* Kids & NIOS Levels */}
                                  <div className="space-y-2">
                                    <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-[var(--accent-teal)] flex items-center gap-1.5">
                                      <BookOpen className="w-3.5 h-3.5" />
                                      <span>Children &amp; NIOS Levels ({parent.kids.length})</span>
                                    </h4>
                                    {parent.kids.length === 0 ? (
                                      <p className="text-xs text-[var(--text-muted)]">
                                        No child profiles added yet.
                                      </p>
                                    ) : (
                                      <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                                        <table className="w-full text-left border-collapse text-xs">
                                          <thead>
                                            <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[11px] font-mono text-[var(--text-muted)] uppercase">
                                              <th className="py-2.5 px-3.5">Child Name</th>
                                              <th className="py-2.5 px-3.5">Age &amp; DOB</th>
                                              <th className="py-2.5 px-3.5">Class / NIOS Level</th>
                                              <th className="py-2.5 px-3.5">Pathway &amp; Target Year</th>
                                              <th className="py-2.5 px-3.5">Readiness &amp; Stage</th>
                                              <th className="py-2.5 px-3.5">Desired Activities</th>
                                            </tr>
                                          </thead>
                                          <tbody className="divide-y divide-[var(--border-subtle)]">
                                            {parent.kids.map((kid) => {
                                              const kidTt = parent.timetables.find(
                                                (tt) => tt.kidId === kid.id
                                              );
                                              return (
                                                <tr key={kid.id}>
                                                  <td className="py-2.5 px-3.5 font-semibold text-[var(--text-main)]">
                                                    {kid.name}
                                                  </td>
                                                  <td className="py-2.5 px-3.5 font-mono tabular-nums text-[var(--text-muted)]">
                                                    {kid.ageYears} yrs · {kid.dateOfBirth || '—'}
                                                  </td>
                                                  <td className="py-2.5 px-3.5 font-semibold text-[var(--text-main)]">
                                                    {kid.currentClassLevel}
                                                  </td>
                                                  <td className="py-2.5 px-3.5 text-[var(--text-muted)]">
                                                    {kid.startingPathway === 'school_transition'
                                                      ? 'School Transition'
                                                      : 'Direct Start'}{' '}
                                                    ·{' '}
                                                    <span className="font-mono tabular-nums">
                                                      NIOS {kid.targetNiosYear}
                                                    </span>
                                                  </td>
                                                  <td className="py-2.5 px-3.5 font-mono tabular-nums">
                                                    {kidTt ? (
                                                      <span className="text-[var(--accent-teal)] font-semibold">
                                                        {kidTt.obeStageCode} · {kidTt.readinessScore}%
                                                      </span>
                                                    ) : (
                                                      <span className="text-[var(--text-muted)]">
                                                        Quiz pending
                                                      </span>
                                                    )}
                                                  </td>
                                                  <td className="py-2.5 px-3.5 text-[var(--text-muted)]">
                                                    {kid.desiredActivities?.length > 0
                                                      ? kid.desiredActivities.join(', ')
                                                      : '—'}
                                                  </td>
                                                </tr>
                                              );
                                            })}
                                          </tbody>
                                        </table>
                                      </div>
                                    )}
                                  </div>

                                  {/* Guardians & Helpers */}
                                  <div className="space-y-2">
                                    <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-[var(--accent-teal)] flex items-center gap-1.5">
                                      <Users className="w-3.5 h-3.5" />
                                      <span>Guardians &amp; Caregivers ({parent.guardians.length})</span>
                                    </h4>
                                    {parent.guardians.length === 0 ? (
                                      <p className="text-xs text-[var(--text-muted)]">
                                        No guardian schedules recorded yet.
                                      </p>
                                    ) : (
                                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        {parent.guardians.map((g) => (
                                          <div
                                            key={g.id}
                                            className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs space-y-1"
                                          >
                                            <div className="flex items-center justify-between gap-2">
                                              <span className="font-bold text-[var(--text-main)]">
                                                {g.name}
                                              </span>
                                              <span className="font-mono text-[11px] text-[var(--accent-teal)]">
                                                {g.memberSlot} · {g.roleType}
                                              </span>
                                            </div>
                                            <p className="text-[var(--text-muted)] font-mono">
                                              {g.jobType || 'Schedule'}{' '}
                                              {g.days ? `· ${g.days}` : ''}{' '}
                                              {g.startTime && g.endTime
                                                ? `· ${g.startTime}–${g.endTime}`
                                                : ''}
                                              {typeof g.commuteMinutes === 'number' && g.commuteMinutes > 0
                                                ? ` · ${g.commuteMinutes}m commute`
                                                : ''}
                                            </p>
                                            {g.subjectsSupported?.length > 0 && (
                                              <p className="text-[var(--text-main)]">
                                                <span className="text-[var(--text-muted)]">Subjects: </span>
                                                {g.subjectsSupported.join(', ')}
                                              </p>
                                            )}
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* ========================================================= */}
                {/* SECTION 3: TUTORS & CERTIFICATIONS                        */}
                {/* ========================================================= */}
                {activeSection === 'tutors' && (
                  <div className="space-y-4">
                    {/* Search & Filter Bar */}
                    <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 flex flex-col md:flex-row gap-3">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search tutors by name, email, qualification, subject, NIOS level, or area..."
                          className="w-full min-h-[40px] pl-10 pr-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            { id: 'all', label: 'All' },
                            { id: 'verified', label: 'Verified' },
                            { id: 'pending', label: 'Pending Verification' },
                            { id: 'blocked', label: 'Blocked' },
                            { id: 'deleted', label: 'Soft Deleted' },
                          ] as { id: EntityFilterStatus; label: string }[]
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setStatusFilter(f.id)}
                            className={`min-h-[38px] px-3 py-1 rounded-xl text-xs font-semibold border cursor-pointer ${
                              statusFilter === f.id
                                ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                                : 'bg-[var(--bg-canvas)] text-[var(--text-main)] border-[var(--border-subtle)]'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {filteredTutors.length === 0 ? (
                      <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-10 text-center space-y-2">
                        <p className="font-display text-base font-bold text-[var(--text-main)]">
                          No tutors match this filter
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {filteredTutors.map((tutor) => {
                          const isOpen = expandedRowId === tutor.id;
                          const moderationEntityId = tutor.accountId || tutor.tutorKey;
                          return (
                            <article
                              key={tutor.id}
                              className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden"
                            >
                              <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                <div className="space-y-1 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2 text-xs">
                                    {renderModerationStatus(tutor.isBlocked, tutor.deletedAt)}
                                    <span className="text-[var(--text-muted)]">·</span>
                                    {tutor.adminVerifiedCredentials ? (
                                      <span className="inline-flex items-center gap-1 font-mono font-semibold text-emerald-700">
                                        <BadgeCheck className="w-4 h-4" />
                                        <span>Verified Credentials</span>
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 font-mono font-semibold text-[var(--text-muted)]">
                                        <Clock className="w-3.5 h-3.5" />
                                        <span>Unverified ({tutor.kycVerificationStatus})</span>
                                      </span>
                                    )}
                                    <span className="text-[var(--text-muted)]">·</span>
                                    <span className="font-mono tabular-nums text-[var(--text-muted)]">
                                      {tutor.verificationDocuments.length} cert doc
                                      {tutor.verificationDocuments.length === 1 ? '' : 's'}
                                    </span>
                                    <span className="text-[var(--text-muted)]">·</span>
                                    <span className="font-mono tabular-nums text-[var(--text-muted)]">
                                      {tutor.bookingsCount} booking
                                      {tutor.bookingsCount === 1 ? '' : 's'}
                                    </span>
                                  </div>

                                  <h3 className="font-display text-base sm:text-lg font-bold text-[var(--text-main)] flex items-center gap-1.5">
                                    <span>{tutor.fullName}</span>
                                    {tutor.adminVerifiedCredentials && (
                                      <BadgeCheck
                                        className="w-4 h-4 text-emerald-600 shrink-0"
                                        aria-label="Verified by Admin"
                                      />
                                    )}
                                  </h3>

                                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-muted)] font-mono">
                                    {tutor.email && (
                                      <span className="inline-flex items-center gap-1">
                                        <Mail className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                                        <span>{tutor.email}</span>
                                      </span>
                                    )}
                                    {tutor.phone && (
                                      <span className="inline-flex items-center gap-1">
                                        <Phone className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                                        <span>{tutor.phone}</span>
                                      </span>
                                    )}
                                    <span className="inline-flex items-center gap-1">
                                      <MapPin className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                                      <span>
                                        {[tutor.area, tutor.city, tutor.pincode]
                                          .filter(Boolean)
                                          .join(', ') || 'Mumbai'}
                                      </span>
                                    </span>
                                    <span>
                                      {tutor.deliveryMode} · {tutor.experienceYears} yrs
                                    </span>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedRowId(isOpen ? null : tutor.id)
                                    }
                                    className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-semibold text-[var(--text-main)] inline-flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <FileCheck2 className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                                    <span>{isOpen ? 'Close Review' : 'Details & Verify'}</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      openDirectNotificationForEntity(
                                        'tutor',
                                        moderationEntityId,
                                        tutor.fullName
                                      )
                                    }
                                    className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold text-[var(--accent-teal)] hover:border-[var(--accent-teal)] inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Bell className="w-3.5 h-3.5" />
                                    <span>Notify</span>
                                  </button>

                                  {!tutor.deletedAt &&
                                    (tutor.isBlocked ? (
                                      <button
                                        type="button"
                                        disabled={busyKey !== null}
                                        onClick={() =>
                                          executeEntityStatusAction(
                                            'tutor',
                                            moderationEntityId,
                                            tutor.fullName,
                                            'unblock'
                                          )
                                        }
                                        className="min-h-[36px] px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-800 inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <UserCheck className="w-3.5 h-3.5" />
                                        <span>Unblock</span>
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setPendingModeration({
                                            entityType: 'tutor',
                                            entityId: moderationEntityId,
                                            entityLabel: tutor.fullName,
                                            action: 'block',
                                          })
                                        }
                                        className="min-h-[36px] px-3 py-1.5 rounded-xl border border-amber-200 bg-amber-50 text-xs font-semibold text-amber-800 inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <Ban className="w-3.5 h-3.5" />
                                        <span>Block</span>
                                      </button>
                                    ))}

                                  {tutor.deletedAt ? (
                                    <button
                                      type="button"
                                      disabled={busyKey !== null}
                                      onClick={() =>
                                        executeEntityStatusAction(
                                          'tutor',
                                          moderationEntityId,
                                          tutor.fullName,
                                          'restore'
                                        )
                                      }
                                      className="min-h-[36px] px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-800 inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" />
                                      <span>Restore</span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPendingModeration({
                                          entityType: 'tutor',
                                          entityId: moderationEntityId,
                                          entityLabel: tutor.fullName,
                                          action: 'soft_delete',
                                        })
                                      }
                                      className="min-h-[36px] px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-800 inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>Soft Delete</span>
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* Expanded Tutor Details + Certifications Review */}
                              {isOpen && (
                                <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/45 p-4 sm:p-6 space-y-5">
                                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                                    <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-1">
                                      <p className="font-mono uppercase text-[11px] text-[var(--text-muted)]">
                                        Academic Profile
                                      </p>
                                      <p className="font-semibold text-[var(--text-main)]">
                                        {tutor.qualification || 'Not provided'}
                                      </p>
                                      {tutor.headline && (
                                        <p className="text-[var(--text-muted)]">{tutor.headline}</p>
                                      )}
                                      <p className="font-mono text-[11px] text-[var(--accent-teal)]">
                                        Levels: {tutor.levels.join(', ') || '—'}
                                      </p>
                                    </div>

                                    <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-1">
                                      <p className="font-mono uppercase text-[11px] text-[var(--text-muted)]">
                                        Subjects Taught
                                      </p>
                                      <p className="text-[var(--text-main)] leading-relaxed">
                                        {tutor.subjects.length > 0
                                          ? tutor.subjects.join(', ')
                                          : 'No subjects selected'}
                                      </p>
                                    </div>

                                    <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-1 font-mono tabular-nums">
                                      <p className="uppercase text-[11px] text-[var(--text-muted)]">
                                        Fee Schedule
                                      </p>
                                      <p className="text-[var(--text-main)]">
                                        Online/mo:{' '}
                                        {tutor.monthlyFeeOnlineInr
                                          ? `₹${tutor.monthlyFeeOnlineInr.toLocaleString('en-IN')}`
                                          : '—'}
                                      </p>
                                      <p className="text-[var(--text-main)]">
                                        Offline/mo:{' '}
                                        {tutor.monthlyFeeOfflineInr
                                          ? `₹${tutor.monthlyFeeOfflineInr.toLocaleString('en-IN')}`
                                          : '—'}
                                      </p>
                                      <p className="text-[var(--text-muted)]">
                                        Trial:{' '}
                                        {tutor.trialSessionFeeInr
                                          ? `₹${tutor.trialSessionFeeInr.toLocaleString('en-IN')}`
                                          : '—'}{' '}
                                        · 2x/wk:{' '}
                                        {tutor.weeklyRecurringFeeInr
                                          ? `₹${tutor.weeklyRecurringFeeInr.toLocaleString('en-IN')}`
                                          : '—'}
                                      </p>
                                    </div>
                                  </div>

                                  {/* Certifications & KYC Documents Review */}
                                  <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-4">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                      <div>
                                        <h4 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-1.5">
                                          <FileText className="w-4 h-4 text-[var(--accent-teal)]" />
                                          <span>Certifications &amp; Identity Verification</span>
                                        </h4>
                                        <p className="text-xs text-[var(--text-muted)]">
                                          Marking this tutor verified displays the Verified tick directly on their Parent Dashboard card.
                                        </p>
                                      </div>
                                      <span className="text-xs font-mono text-[var(--text-muted)]">
                                        Key: {tutor.tutorKey}
                                      </span>
                                    </div>

                                    {tutor.verificationDocuments.length === 0 ? (
                                      <p className="text-xs text-[var(--text-muted)] bg-[var(--bg-canvas)] rounded-xl p-3 border border-[var(--border-subtle)]">
                                        No degree certificate or government ID document has been uploaded by this tutor yet. You can still verify or revoke credentials manually below.
                                      </p>
                                    ) : (
                                      <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
                                        {tutor.verificationDocuments.map((doc) => (
                                          <div
                                            key={doc.id}
                                            className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                                          >
                                            <div className="space-y-0.5 min-w-0">
                                              <p className="font-bold text-[var(--text-main)]">
                                                {doc.documentKind === 'degree_certificate'
                                                  ? `Degree / Qualification Certificate${doc.documentSubtype ? ` (${doc.documentSubtype})` : ''}`
                                                  : `Government ID Proof${doc.documentSubtype ? ` (${doc.documentSubtype})` : ''}`}
                                              </p>
                                              <p className="font-mono text-[var(--text-muted)] truncate">
                                                {doc.fileName} · {formatFileSize(doc.fileSizeBytes)} ·
                                                Uploaded {formatShortDate(doc.uploadedAt)}
                                              </p>
                                              <p className="font-mono text-[11px]">
                                                Status:{' '}
                                                <strong
                                                  className={
                                                    doc.verificationStatus === 'verified'
                                                      ? 'text-emerald-700'
                                                      : doc.verificationStatus === 'rejected'
                                                        ? 'text-rose-700'
                                                        : 'text-amber-700'
                                                  }
                                                >
                                                  {doc.verificationStatus}
                                                </strong>
                                                {doc.reviewerNotes ? ` · ${doc.reviewerNotes}` : ''}
                                              </p>
                                            </div>

                                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                                              <button
                                                type="button"
                                                disabled={loadingDocId === doc.id}
                                                onClick={() => handlePreviewTutorDocument(doc)}
                                                className="min-h-[34px] px-3 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent-teal)] inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                                              >
                                                <ExternalLink className="w-3.5 h-3.5" />
                                                <span>
                                                  {loadingDocId === doc.id
                                                    ? 'Loading...'
                                                    : 'Preview File'}
                                                </span>
                                              </button>

                                              <button
                                                type="button"
                                                disabled={busyKey !== null}
                                                onClick={() =>
                                                  handleToggleTutorVerification(
                                                    tutor,
                                                    true,
                                                    doc,
                                                    'verified'
                                                  )
                                                }
                                                className="min-h-[34px] px-3 py-1 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                                              >
                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                <span>Approve</span>
                                              </button>

                                              <button
                                                type="button"
                                                disabled={busyKey !== null}
                                                onClick={() =>
                                                  handleToggleTutorVerification(
                                                    tutor,
                                                    false,
                                                    doc,
                                                    'rejected'
                                                  )
                                                }
                                                className="min-h-[34px] px-3 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-800 text-xs font-semibold hover:bg-rose-100 inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                                              >
                                                <XCircle className="w-3.5 h-3.5" />
                                                <span>Reject</span>
                                              </button>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    )}

                                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                                      <input
                                        type="text"
                                        value={verificationNotes[tutor.tutorKey] || ''}
                                        onChange={(e) =>
                                          setVerificationNotes((prev) => ({
                                            ...prev,
                                            [tutor.tutorKey]: e.target.value,
                                          }))
                                        }
                                        placeholder="Optional reviewer note (e.g. M.Sc. Mumbai University degree verified)"
                                        className="flex-1 min-h-[38px] px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                                      />
                                      {tutor.adminVerifiedCredentials ? (
                                        <button
                                          type="button"
                                          disabled={busyKey !== null}
                                          onClick={() =>
                                            handleToggleTutorVerification(tutor, false)
                                          }
                                          className="min-h-[38px] px-4 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-800 hover:bg-rose-100 inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                                        >
                                          <XCircle className="w-4 h-4" />
                                          <span>Revoke Verified Tick</span>
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          disabled={busyKey !== null}
                                          onClick={() =>
                                            handleToggleTutorVerification(tutor, true)
                                          }
                                          className="min-h-[38px] px-4 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                                        >
                                          <BadgeCheck className="w-4 h-4" />
                                          <span>Mark Tutor Verified</span>
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* ========================================================= */}
                {/* SECTION 4: ACTIVITY PROVIDERS                             */}
                {/* ========================================================= */}
                {activeSection === 'providers' && (
                  <div className="space-y-4">
                    <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 flex flex-col md:flex-row gap-3">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search activity providers by studio, owner, offering, category, area, or PIN..."
                          className="w-full min-h-[40px] pl-10 pr-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            { id: 'all', label: 'All' },
                            { id: 'verified', label: 'Verified' },
                            { id: 'pending', label: 'Unverified' },
                            { id: 'blocked', label: 'Blocked' },
                            { id: 'deleted', label: 'Soft Deleted' },
                          ] as { id: EntityFilterStatus; label: string }[]
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setStatusFilter(f.id)}
                            className={`min-h-[38px] px-3 py-1 rounded-xl text-xs font-semibold border cursor-pointer ${
                              statusFilter === f.id
                                ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                                : 'bg-[var(--bg-canvas)] text-[var(--text-main)] border-[var(--border-subtle)]'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {filteredProviders.length === 0 ? (
                      <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-10 text-center space-y-2">
                        <p className="font-display text-base font-bold text-[var(--text-main)]">
                          No activity providers match this filter
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {filteredProviders.map((provider) => {
                          const isOpen = expandedRowId === provider.id;
                          const isVerified = provider.verificationStatus === 'verified';
                          return (
                            <article
                              key={provider.id}
                              className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden"
                            >
                              <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                <div className="space-y-1 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2 text-xs">
                                    {renderModerationStatus(
                                      provider.isBlocked,
                                      provider.deletedAt
                                    )}
                                    <span className="text-[var(--text-muted)]">·</span>
                                    {isVerified ? (
                                      <span className="inline-flex items-center gap-1 font-mono font-semibold text-emerald-700">
                                        <BadgeCheck className="w-4 h-4" />
                                        <span>Verified Provider</span>
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 font-mono font-semibold text-[var(--text-muted)]">
                                        <Clock className="w-3.5 h-3.5" />
                                        <span>{provider.verificationStatus || 'unverified'}</span>
                                      </span>
                                    )}
                                    <span className="text-[var(--text-muted)]">·</span>
                                    <span className="font-mono text-[var(--accent-teal)]">
                                      {provider.section} · {provider.categoryName}
                                    </span>
                                    <span className="text-[var(--text-muted)]">·</span>
                                    <span className="font-mono tabular-nums text-[var(--text-muted)]">
                                      {provider.bookingsCount} booking
                                      {provider.bookingsCount === 1 ? '' : 's'}
                                    </span>
                                  </div>

                                  <h3 className="font-display text-base sm:text-lg font-bold text-[var(--text-main)] flex items-center gap-1.5">
                                    <span>{provider.businessName}</span>
                                    {isVerified && (
                                      <BadgeCheck
                                        className="w-4 h-4 text-emerald-600 shrink-0"
                                        aria-label="Verified by Admin"
                                      />
                                    )}
                                  </h3>

                                  <p className="text-xs text-[var(--text-main)]">
                                    {provider.offeringTitle}
                                    {provider.ownerName && provider.ownerName !== provider.businessName
                                      ? ` · Owner: ${provider.ownerName}`
                                      : ''}
                                  </p>

                                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-muted)] font-mono">
                                    {provider.email && (
                                      <span className="inline-flex items-center gap-1">
                                        <Mail className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                                        <span>{provider.email}</span>
                                      </span>
                                    )}
                                    {provider.phone && (
                                      <span className="inline-flex items-center gap-1">
                                        <Phone className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                                        <span>{provider.phone}</span>
                                      </span>
                                    )}
                                    <span className="inline-flex items-center gap-1">
                                      <MapPin className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                                      <span>
                                        {[provider.area, provider.city, provider.pincode]
                                          .filter(Boolean)
                                          .join(', ') || 'Mumbai'}
                                      </span>
                                    </span>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedRowId(isOpen ? null : provider.id)
                                    }
                                    className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-semibold text-[var(--text-main)] inline-flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <Building2 className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                                    <span>{isOpen ? 'Close Review' : 'Details & Verify'}</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      openDirectNotificationForEntity(
                                        'activity_provider',
                                        provider.id,
                                        provider.businessName
                                      )
                                    }
                                    className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold text-[var(--accent-teal)] hover:border-[var(--accent-teal)] inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Bell className="w-3.5 h-3.5" />
                                    <span>Notify</span>
                                  </button>

                                  {!provider.deletedAt &&
                                    (provider.isBlocked ? (
                                      <button
                                        type="button"
                                        disabled={busyKey !== null}
                                        onClick={() =>
                                          executeEntityStatusAction(
                                            'activity_provider',
                                            provider.id,
                                            provider.businessName,
                                            'unblock'
                                          )
                                        }
                                        className="min-h-[36px] px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-800 inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <UserCheck className="w-3.5 h-3.5" />
                                        <span>Unblock</span>
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setPendingModeration({
                                            entityType: 'activity_provider',
                                            entityId: provider.id,
                                            entityLabel: provider.businessName,
                                            action: 'block',
                                          })
                                        }
                                        className="min-h-[36px] px-3 py-1.5 rounded-xl border border-amber-200 bg-amber-50 text-xs font-semibold text-amber-800 inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <Ban className="w-3.5 h-3.5" />
                                        <span>Block</span>
                                      </button>
                                    ))}

                                  {provider.deletedAt ? (
                                    <button
                                      type="button"
                                      disabled={busyKey !== null}
                                      onClick={() =>
                                        executeEntityStatusAction(
                                          'activity_provider',
                                          provider.id,
                                          provider.businessName,
                                          'restore'
                                        )
                                      }
                                      className="min-h-[36px] px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-800 inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" />
                                      <span>Restore</span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPendingModeration({
                                          entityType: 'activity_provider',
                                          entityId: provider.id,
                                          entityLabel: provider.businessName,
                                          action: 'soft_delete',
                                        })
                                      }
                                      className="min-h-[36px] px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-800 inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>Soft Delete</span>
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* Expanded Activity Provider Review & Verification */}
                              {isOpen && (
                                <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/45 p-4 sm:p-6 space-y-4">
                                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                                    <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-1">
                                      <p className="font-mono uppercase text-[11px] text-[var(--text-muted)]">
                                        Venue &amp; Format
                                      </p>
                                      <p className="font-semibold text-[var(--text-main)]">
                                        {provider.deliveryFormat || 'In-Person Studio'}
                                      </p>
                                      <p className="text-[var(--text-muted)]">
                                        {provider.address || `${provider.area || ''}, ${provider.city || 'Mumbai'}`}
                                      </p>
                                      <p className="font-mono text-[11px] text-[var(--accent-teal)]">
                                        {provider.accountClaimed
                                          ? 'Portal Account Claimed'
                                          : 'Directory Listing (Unclaimed)'}
                                      </p>
                                    </div>

                                    <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-1 font-mono tabular-nums">
                                      <p className="uppercase text-[11px] text-[var(--text-muted)]">
                                        Pricing, Ages &amp; Seats
                                      </p>
                                      <p className="text-[var(--text-main)]">
                                        Ages:{' '}
                                        {provider.ageMin ?? '—'} – {provider.ageMax ?? '—'} yrs
                                      </p>
                                      <p className="text-[var(--text-main)]">
                                        Fee:{' '}
                                        {provider.priceMinInr
                                          ? `₹${provider.priceMinInr.toLocaleString('en-IN')}${
                                              provider.priceMaxInr &&
                                              provider.priceMaxInr > provider.priceMinInr
                                                ? ` – ₹${provider.priceMaxInr.toLocaleString('en-IN')}`
                                                : ''
                                            }`
                                          : 'On request'}
                                      </p>
                                      <p className="text-[var(--text-muted)]">
                                        Seats: {provider.seatsBooked ?? 0} booked /{' '}
                                        {provider.totalSeats ?? 12} total ({provider.remainingSeats ?? 12} left)
                                      </p>
                                    </div>

                                    <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-1">
                                      <p className="font-mono uppercase text-[11px] text-[var(--text-muted)]">
                                        Schedule &amp; Specialities
                                      </p>
                                      <p className="font-semibold text-[var(--text-main)]">
                                        {provider.schedule || 'Schedule on request'}
                                      </p>
                                      <p className="text-[var(--text-muted)]">
                                        {provider.specialities || '—'}
                                      </p>
                                      {provider.website && (
                                        <p className="font-mono text-[11px] text-[var(--accent-teal)] truncate">
                                          {provider.website}
                                        </p>
                                      )}
                                    </div>
                                  </div>

                                  <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 space-y-3">
                                    <div>
                                      <h4 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-1.5">
                                        <BadgeCheck className="w-4 h-4 text-[var(--accent-teal)]" />
                                        <span>Certification &amp; Studio Verification</span>
                                      </h4>
                                      <p className="text-xs text-[var(--text-muted)]">
                                        Marking this activity provider Verified displays the Verified tick directly on their Parent Dashboard activity card.
                                      </p>
                                    </div>

                                    {(provider.verificationDocuments || []).length === 0 ? (
                                      <p className="text-xs text-[var(--text-muted)] bg-[var(--bg-canvas)] rounded-xl p-3 border border-[var(--border-subtle)]">
                                        No government ID document has been uploaded by this activity provider yet. You can still verify or revoke manually below.
                                      </p>
                                    ) : (
                                      <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
                                        {provider.verificationDocuments.map((doc) => (
                                          <div
                                            key={doc.id}
                                            className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                                          >
                                            <div className="space-y-0.5 min-w-0">
                                              <p className="font-bold text-[var(--text-main)]">
                                                {`Government ID Proof${doc.documentSubtype ? ` (${doc.documentSubtype})` : ''}`}
                                              </p>
                                              <p className="font-mono text-[var(--text-muted)] truncate">
                                                {doc.fileName} · {formatFileSize(doc.fileSizeBytes)} ·
                                                Uploaded {formatShortDate(doc.uploadedAt)}
                                              </p>
                                              <p className="font-mono text-[11px]">
                                                Status:{' '}
                                                <strong
                                                  className={
                                                    doc.verificationStatus === 'verified'
                                                      ? 'text-emerald-700'
                                                      : doc.verificationStatus === 'rejected'
                                                        ? 'text-rose-700'
                                                        : 'text-amber-700'
                                                  }
                                                >
                                                  {doc.verificationStatus}
                                                </strong>
                                                {doc.reviewerNotes ? ` · ${doc.reviewerNotes}` : ''}
                                              </p>
                                            </div>

                                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                                              <button
                                                type="button"
                                                disabled={loadingDocId === doc.id}
                                                onClick={() => handlePreviewTutorDocument(doc)}
                                                className="min-h-[34px] px-3 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent-teal)] inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                                              >
                                                <ExternalLink className="w-3.5 h-3.5" />
                                                <span>
                                                  {loadingDocId === doc.id ? 'Loading...' : 'Preview File'}
                                                </span>
                                              </button>

                                              <button
                                                type="button"
                                                disabled={busyKey !== null}
                                                onClick={() =>
                                                  handleReviewProviderDocument(provider, doc, 'verified')
                                                }
                                                className="min-h-[34px] px-3 py-1 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                                              >
                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                <span>Approve</span>
                                              </button>

                                              <button
                                                type="button"
                                                disabled={busyKey !== null}
                                                onClick={() =>
                                                  handleReviewProviderDocument(provider, doc, 'rejected')
                                                }
                                                className="min-h-[34px] px-3 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-800 text-xs font-semibold hover:bg-rose-100 inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                                              >
                                                <XCircle className="w-3.5 h-3.5" />
                                                <span>Reject</span>
                                              </button>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    )}

                                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                                      <input
                                        type="text"
                                        value={
                                          verificationNotes[provider.id] ??
                                          provider.certificationNotes ??
                                          ''
                                        }
                                        onChange={(e) =>
                                          setVerificationNotes((prev) => ({
                                            ...prev,
                                            [provider.id]: e.target.value,
                                          }))
                                        }
                                        placeholder="Optional certification / inspection note (e.g. Coach license & studio address verified)"
                                        className="flex-1 min-h-[38px] px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                                      />
                                      {isVerified ? (
                                        <button
                                          type="button"
                                          disabled={busyKey !== null}
                                          onClick={() =>
                                            handleToggleProviderVerification(provider, false)
                                          }
                                          className="min-h-[38px] px-4 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-800 hover:bg-rose-100 inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                                        >
                                          <XCircle className="w-4 h-4" />
                                          <span>Revoke Verified Tick</span>
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          disabled={busyKey !== null}
                                          onClick={() =>
                                            handleToggleProviderVerification(provider, true)
                                          }
                                          className="min-h-[38px] px-4 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                                        >
                                          <BadgeCheck className="w-4 h-4" />
                                          <span>Mark Provider Verified</span>
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* ========================================================= */}
                {/* SECTION 5: NOTIFICATIONS CENTER                           */}
                {/* ========================================================= */}
                {activeSection === 'circles' && <AdminCirclesSection session={session} />}

                {activeSection === 'notifications' && (
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                    {/* Composer */}
                    <form
                      onSubmit={handleSendNotification}
                      className="xl:col-span-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4"
                    >
                      <div>
                        <h2 className="font-display text-base sm:text-lg font-bold text-[var(--text-main)]">
                          Compose Notification
                        </h2>
                        <p className="text-xs text-[var(--text-muted)]">
                          Send announcements to all users, an entire portal group, or a specific parent, tutor, or activity provider.
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-[var(--text-main)]">
                          Target Portal Group
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          {(
                            [
                              { id: 'all', label: 'All Portals' },
                              { id: 'parent', label: 'Parents' },
                              { id: 'tutor', label: 'Tutors' },
                              { id: 'activity_provider', label: 'Activity Providers' },
                            ] as { id: AdminNotificationRole; label: string }[]
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                setNotifRole(opt.id);
                                if (opt.id === 'all') {
                                  setNotifScope('all');
                                }
                                setNotifTargetId('');
                                setNotifTargetSearch('');
                              }}
                              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                                notifRole === opt.id
                                  ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                                  : 'bg-[var(--bg-canvas)] text-[var(--text-main)] border-[var(--border-subtle)]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {notifRole !== 'all' && (
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-[var(--text-main)]">
                            Delivery Scope
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setNotifScope('all');
                                setNotifTargetId('');
                              }}
                              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                                notifScope === 'all'
                                  ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                                  : 'bg-[var(--bg-canvas)] text-[var(--text-main)] border-[var(--border-subtle)]'
                              }`}
                            >
                              All{' '}
                              {notifRole === 'parent'
                                ? 'Parents'
                                : notifRole === 'tutor'
                                  ? 'Tutors'
                                  : 'Providers'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setNotifScope('specific')}
                              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                                notifScope === 'specific'
                                  ? 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                                  : 'bg-[var(--bg-canvas)] text-[var(--text-main)] border-[var(--border-subtle)]'
                              }`}
                            >
                              Specific Recipient
                            </button>
                          </div>
                        </div>
                      )}

                      {notifRole !== 'all' && notifScope === 'specific' && (
                        <div className="space-y-2">
                          <label
                            htmlFor="notif-recipient-select"
                            className="block text-xs font-semibold text-[var(--text-main)]"
                          >
                            Select Recipient
                          </label>
                          <input
                            type="text"
                            value={notifTargetSearch}
                            onChange={(e) => setNotifTargetSearch(e.target.value)}
                            placeholder="Filter recipients by name or email..."
                            className="w-full min-h-[38px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                          />
                          <select
                            id="notif-recipient-select"
                            value={notifTargetId}
                            onChange={(e) => setNotifTargetId(e.target.value)}
                            className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                          >
                            <option value="">-- Choose recipient --</option>
                            {specificRecipientOptions.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {opt.label} ({opt.sublabel})
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-[var(--text-main)]">
                          Priority Level
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          {(
                            [
                              { id: 'info', label: 'Info' },
                              { id: 'important', label: 'Important' },
                              { id: 'urgent', label: 'Urgent' },
                            ] as { id: AdminNotificationPriority; label: string }[]
                          ).map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => setNotifPriority(p.id)}
                              className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-semibold border cursor-pointer ${
                                notifPriority === p.id
                                  ? p.id === 'urgent'
                                    ? 'bg-rose-700 text-white border-rose-700'
                                    : p.id === 'important'
                                      ? 'bg-amber-600 text-white border-amber-600'
                                      : 'bg-[var(--accent-teal)] text-white border-[var(--accent-teal)]'
                                  : 'bg-[var(--bg-canvas)] text-[var(--text-main)] border-[var(--border-subtle)]'
                              }`}
                            >
                              {p.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="notif-title"
                          className="block text-xs font-semibold text-[var(--text-main)]"
                        >
                          Notification Title
                        </label>
                        <input
                          id="notif-title"
                          type="text"
                          required
                          value={notifTitle}
                          onChange={(e) => setNotifTitle(e.target.value)}
                          placeholder="e.g. NIOS October Exam TMA Submission Reminder"
                          className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="notif-message"
                          className="block text-xs font-semibold text-[var(--text-main)]"
                        >
                          Message
                        </label>
                        <textarea
                          id="notif-message"
                          required
                          rows={4}
                          value={notifMessage}
                          onChange={(e) => setNotifMessage(e.target.value)}
                          placeholder="Write clear, actionable details for the recipient(s)..."
                          className="w-full p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--accent-teal)]"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={sendingNotif}
                        className="gs-btn-primary w-full min-h-[44px] rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        <Send className="w-4 h-4" />
                        <span>{sendingNotif ? 'Publishing...' : 'Send Notification'}</span>
                      </button>
                    </form>

                    {/* Sent History */}
                    <div className="xl:col-span-7 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 sm:p-6 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h2 className="font-display text-base sm:text-lg font-bold text-[var(--text-main)]">
                            Active Notifications Log
                          </h2>
                          <p className="text-xs text-[var(--text-muted)]">
                            Visible inside matching Parent, Tutor, and Activity Provider dashboards
                          </p>
                        </div>
                        <span className="font-mono tabular-nums text-xs text-[var(--text-muted)]">
                          {notifications.length} active
                        </span>
                      </div>

                      {notifications.length === 0 ? (
                        <div className="py-10 text-center text-xs text-[var(--text-muted)] border-t border-[var(--border-subtle)]">
                          No notifications have been sent yet.
                        </div>
                      ) : (
                        <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
                          {notifications.map((n) => {
                            const audienceLabel =
                              n.recipientRole === 'all'
                                ? 'All Users (Parents, Tutors & Providers)'
                                : n.targetScope === 'all'
                                  ? `All ${
                                      n.recipientRole === 'parent'
                                        ? 'Parents'
                                        : n.recipientRole === 'tutor'
                                          ? 'Tutors'
                                          : 'Activity Providers'
                                    }`
                                  : `${
                                      n.recipientRole === 'parent'
                                        ? 'Parent'
                                        : n.recipientRole === 'tutor'
                                          ? 'Tutor'
                                          : 'Provider'
                                    }: ${n.targetEntityLabel || n.targetEntityId}`;
                            return (
                              <div
                                key={n.id}
                                className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                              >
                                <div className="space-y-1 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                                    <span
                                      className={`font-semibold uppercase ${
                                        n.priority === 'urgent'
                                          ? 'text-rose-700'
                                          : n.priority === 'important'
                                            ? 'text-amber-700'
                                            : 'text-[var(--accent-teal)]'
                                      }`}
                                    >
                                      {n.priority}
                                    </span>
                                    <span className="text-[var(--text-muted)]">·</span>
                                    <span className="font-semibold text-[var(--text-main)]">
                                      {audienceLabel}
                                    </span>
                                    <span className="text-[var(--text-muted)]">·</span>
                                    <span className="text-[var(--text-muted)] tabular-nums">
                                      {formatShortDate(n.createdAt)} · {n.readCount} read
                                    </span>
                                  </div>
                                  <p className="text-sm font-bold text-[var(--text-main)]">
                                    {n.title}
                                  </p>
                                  <p className="text-xs text-[var(--text-muted)] whitespace-pre-line leading-relaxed">
                                    {n.message}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  disabled={busyKey === `del-notif:${n.id}`}
                                  onClick={() => handleDeleteNotification(n.id)}
                                  className="min-h-[34px] px-2.5 py-1 rounded-lg border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-50 inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Remove</span>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </main>
        </div>
      </div>

      {/* Secure Verification Document Preview Modal (Canvas PDF + Blob Image, zero iframes) */}
      {docPreviewModal && (
        <AdminDocumentPreviewModal
          doc={docPreviewModal}
          onClose={() => setDocPreviewModal(null)}
        />
      )}
    </div>
  );
};
