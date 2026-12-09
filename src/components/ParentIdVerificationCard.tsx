import React, { useEffect, useRef, useState } from 'react';
import { BadgeCheck, FileText, IdCard, Loader2, ShieldCheck, Trash2, Upload } from 'lucide-react';
import {
  fetchParentVerification,
  removeParentVerificationDocument,
  TUTOR_ID_DOCUMENT_OPTIONS,
  uploadParentVerificationDocument,
  type ParentVerification,
} from '../lib/api/index.ts';

const ACCEPTED_DOC_FILE_INPUT = 'image/jpeg,image/png,image/webp,application/pdf,.jpg,.jpeg,.png,.webp,.pdf';

const formatFileSize = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

const STATUS_COPY: Record<ParentVerification['verificationStatus'], { label: string; className: string }> = {
  verified: { label: 'Verified by GharShalaHub', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  pending: { label: 'Pending admin review', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  rejected: { label: 'Rejected — please re-upload', className: 'bg-rose-50 text-rose-700 border-rose-200' },
  unverified: { label: 'Not verified yet', className: 'bg-[var(--bg-canvas)] text-[var(--text-muted)] border-[var(--border-subtle)]' },
};

/**
 * Parent identity verification (Government ID reviewed by GharShala Admin), on the parent
 * account page. Verified parents will be able to join neighbourhood circles and meetups.
 */
export const ParentIdVerificationCard: React.FC = () => {
  const [verification, setVerification] = useState<ParentVerification | null>(null);
  const [loading, setLoading] = useState(true);
  const [documentType, setDocumentType] = useState<string>(TUTOR_ID_DOCUMENT_OPTIONS[0]);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'info' | 'error'; message: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    fetchParentVerification().then((v) => {
      if (!active) return;
      setVerification(v);
      const existing = v?.documents.find((d) => d.documentCategory === 'id_proof');
      if (existing?.documentType) setDocumentType(existing.documentType);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const doc = verification?.documents.find((d) => d.documentCategory === 'id_proof') || null;
  const status = verification?.verificationStatus ?? 'unverified';

  const handleUpload = async (file?: File) => {
    if (!file) return;
    setFeedback(null);
    setUploading(true);
    const res = await uploadParentVerificationDocument({ documentType, file });
    setUploading(false);
    if (res.error || !res.verification) {
      setFeedback({ tone: 'error', message: res.error || 'Could not upload your ID document. Please try again.' });
      return;
    }
    setPreviewUrl(file.type.startsWith('image/') ? URL.createObjectURL(file) : null);
    setVerification(res.verification);
    setFeedback({
      tone: 'success',
      message: `${documentType} uploaded securely. Our team will review it and you’ll see “Verified” here once approved.`,
    });
  };

  const handleRemove = async () => {
    setFeedback(null);
    setRemoving(true);
    const res = await removeParentVerificationDocument();
    setRemoving(false);
    if (!res.ok) {
      setFeedback({ tone: 'error', message: res.error || 'Could not remove your ID document.' });
      return;
    }
    setPreviewUrl(null);
    setVerification((v) => (v ? { ...v, verificationStatus: 'unverified', documents: [] } : v));
    if (fileInputRef.current) fileInputRef.current.value = '';
    setFeedback({ tone: 'info', message: 'ID document removed. You can upload a replacement anytime.' });
  };

  return (
    <section className="gs-card rounded-2xl p-6 sm:p-8 space-y-4" aria-labelledby="parent-id-verification-title">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
        <div className="space-y-1">
          <h2
            id="parent-id-verification-title"
            className="font-display text-xl font-bold text-[var(--text-main)] flex items-center gap-2"
          >
            <BadgeCheck className="w-5 h-5 text-[var(--accent-teal)]" />
            <span>Identity Verification</span>
          </h2>
          <p className="text-xs text-[var(--text-muted)] max-w-2xl">
            Upload a valid government ID. It is stored privately and only GharShalaHub Admin can view it. Verified
            parents can join neighbourhood circles and meetups with other families.
          </p>
        </div>
        {!loading && (
          <span
            className={`self-start inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold px-2.5 py-1 rounded-md border ${STATUS_COPY[status].className}`}
          >
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            {STATUS_COPY[status].label}
          </span>
        )}
      </div>

      {loading ? (
        <p className="text-xs text-[var(--text-muted)] inline-flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Loading verification status…
        </p>
      ) : (
        <div className="rounded-xl bg-white border border-[var(--border-subtle)] p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-7">
              <label
                htmlFor="parent-id-doc-type"
                className="block text-xs font-bold text-[var(--text-main)] mb-1.5 flex items-center gap-1.5"
              >
                <IdCard className="w-4 h-4 text-[var(--accent-teal)]" />
                <span>Valid Identification Document</span>
              </label>
              <select
                id="parent-id-doc-type"
                value={documentType}
                onChange={(e) => setDocumentType(e.target.value)}
                className="gs-input w-full min-h-[40px] px-3.5 py-2 rounded-xl text-sm bg-white"
              >
                {TUTOR_ID_DOCUMENT_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-5 flex sm:justify-end">
              <input
                ref={fileInputRef}
                id="parent-id-proof-file"
                type="file"
                accept={ACCEPTED_DOC_FILE_INPUT}
                onChange={(e) => {
                  void handleUpload(e.target.files?.[0]);
                  e.target.value = '';
                }}
                className="sr-only"
              />
              <label
                htmlFor="parent-id-proof-file"
                className={`gs-btn-outline min-h-[40px] w-full sm:w-auto px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  uploading ? 'opacity-60 pointer-events-none' : ''
                }`}
              >
                <Upload className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                <span>{uploading ? 'Uploading...' : doc ? 'Replace ID Image / PDF' : 'Attach ID Image / PDF'}</span>
              </label>
            </div>
          </div>

          {doc ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-3">
              <div className="flex items-center gap-3 min-w-0">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Uploaded identification document preview"
                    className="w-11 h-11 rounded-lg object-cover border border-[var(--border-subtle)] shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-lg bg-white border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5 text-[var(--accent-teal)]" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--text-main)] truncate">
                    {doc.documentType} — {doc.originalFileName}
                  </p>
                  <p className="text-[11px] font-mono text-[var(--text-muted)]">
                    {doc.mimeType === 'application/pdf' ? 'PDF' : 'Image'} · {formatFileSize(doc.fileSizeBytes)}
                  </p>
                  {(doc.adminNotes || verification?.verificationNotes) && status === 'rejected' && (
                    <p className="text-[11px] text-rose-700 mt-1">Note: {doc.adminNotes || verification?.verificationNotes}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                disabled={removing}
                onClick={() => void handleRemove()}
                className="text-xs font-semibold text-rose-700 hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{removing ? 'Removing...' : 'Remove'}</span>
              </button>
            </div>
          ) : (
            <p className="text-[11px] text-[var(--text-muted)]">
              Choose Aadhaar Card, Driving License, Passport, PAN Card, or Voter ID and attach a clear scan or photo
              (JPG, PNG, WebP, or PDF, max 5 MB). Tip: you can mask the first 8 digits of your Aadhaar number.
            </p>
          )}

          {feedback && (
            <p
              role={feedback.tone === 'error' ? 'alert' : 'status'}
              className={`text-[11px] font-medium px-3 py-2 rounded-lg border ${
                feedback.tone === 'error'
                  ? 'bg-rose-50 text-rose-800 border-rose-200'
                  : feedback.tone === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {feedback.message}
            </p>
          )}
        </div>
      )}
    </section>
  );
};
