import React, { useState } from 'react';
import { ShieldCheck, Lock, ArrowRight } from 'lucide-react';
import { TranslationStrings } from '../i18n/translations.ts';
import {
  FamilyProfile,
  ParentalConsentRecord,
  recordParentalConsent,
} from '../lib/api/index.ts';
import { formatDisplayDate } from '../lib/displayText.ts';

interface ConsentAndChildrenScreenProps {
  t: TranslationStrings;
  family: FamilyProfile;
  existingConsent: ParentalConsentRecord | null;
  onConsentRecorded: (consent: ParentalConsentRecord) => void;
}

export const ParentalConsentScreen: React.FC<ConsentAndChildrenScreenProps> = ({
  t,
  family,
  existingConsent,
  onConsentRecorded,
}) => {
  const [checked, setChecked] = useState(!!existingConsent);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rawVersion = existingConsent?.consentVersion || t.consent.versionCode;
  const friendlyVersion = rawVersion.match(/^v\d+(?:\.\d+)*/i)?.[0] || rawVersion;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checked) {
      setError('Please check the box to confirm parental consent before adding child profiles.');
      return;
    }

    setSaving(true);
    setError(null);
    const res = await recordParentalConsent(
      family,
      t.consent.versionCode,
      t.consent.versionText
    );
    setSaving(false);

    if (res.error || !res.consent) {
      setError(res.error || 'Could not record consent. Please try again.');
      return;
    }

    onConsentRecorded(res.consent);
  };

  return (
    <div className="min-h-[calc(100vh-72px)] bg-[var(--bg-canvas)] py-10 px-4">
      <div className="max-w-2xl mx-auto gs-card rounded-2xl p-6 sm:p-9">
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-teal)] mb-2">
          <ShieldCheck className="w-4 h-4" />
          <span>{t.consent.kicker}</span>
        </div>

        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-main)] mb-2">
          {t.consent.title}
        </h1>
        <p className="text-sm sm:text-base text-[var(--text-muted)] leading-relaxed mb-6">
          {t.consent.subtitle}
        </p>

        {/* Three Non-Negotiable Safeguard Clauses */}
        <div className="space-y-3.5 mb-6">
          {t.consent.clauses.map((clause, idx) => (
            <div
              key={idx}
              className="gs-subcard p-4 rounded-xl"
            >
              <h2 className="font-display text-sm sm:text-base font-bold text-[var(--text-main)] mb-1">
                {clause.title}
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                {clause.body}
              </p>
            </div>
          ))}
        </div>

        {/* Official Consent Text Box */}
        <div className="gs-subcard p-4 rounded-xl mb-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)] mb-2 pb-2 border-b border-[var(--border-subtle)]">
            <span>Parent Account: <strong className="text-[var(--text-main)]">{family.email}</strong></span>
            <span>
              {existingConsent?.consentedAt
                ? `Consent recorded on ${formatDisplayDate(existingConsent.consentedAt)} (version ${friendlyVersion})`
                : `Consent version ${friendlyVersion}`}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[var(--text-main)] leading-relaxed">
            “{t.consent.versionText}”
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleConfirm} className="space-y-5">
          <label
            htmlFor="parental-consent-checkbox"
            className="flex items-start gap-3.5 p-4 rounded-xl border border-[#0F766E]/30 bg-[#F0FDFA] cursor-pointer select-none"
          >
            <input
              id="parental-consent-checkbox"
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="mt-0.5 w-5 h-5 rounded border-[var(--border-subtle)] text-[var(--accent-teal)] focus:ring-[var(--accent-teal)] shrink-0"
            />
            <span className="text-sm font-medium text-[var(--text-main)] leading-snug">
              {t.consent.checkboxLabel}
            </span>
          </label>

          <button
            type="submit"
            disabled={!checked || saving}
            className="gs-btn-primary w-full min-h-[52px] px-6 py-3.5 rounded-xl disabled:opacity-50 font-semibold text-base flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
          >
            <Lock className="w-4 h-4" />
            <span>{saving ? 'Recording Consent...' : t.consent.confirmButton}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
