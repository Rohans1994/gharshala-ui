import React, { useState } from 'react';
import { UserPlus, CheckCircle2, ArrowRight, Calendar, GraduationCap, ShieldCheck } from 'lucide-react';
import { TranslationStrings } from '../i18n/translations.ts';
import {
  FamilyProfile,
  ParentalConsentRecord,
  ChildProfile,
  addChildSubProfile,
} from '../lib/api/index.ts';
import { formatDisplayDate } from '../lib/displayText.ts';

interface ChildProfileSetupProps {
  t: TranslationStrings;
  family: FamilyProfile;
  consent: ParentalConsentRecord;
  childrenList: ChildProfile[];
  selectedChildId: string | null;
  onChildAdded: (child: ChildProfile) => void;
  onSelectChildForQuiz: (child: ChildProfile) => void;
}

const NIOS_CLASS_LEVELS = [
  'NIOS OBE Level A (Equivalent to Class 1 – 3)',
  'NIOS OBE Level B (Equivalent to Class 4 – 5)',
  'NIOS OBE Level C (Equivalent to Class 6 – 8)',
  'NIOS Secondary Track (Class 9 – 10 Preparation)',
];

export const ChildProfileSetup: React.FC<ChildProfileSetupProps> = ({
  t,
  family,
  consent,
  childrenList,
  selectedChildId,
  onChildAdded,
  onSelectChildForQuiz,
}) => {
  const [name, setName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [currentClassLevel, setCurrentClassLevel] = useState(NIOS_CLASS_LEVELS[2]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAddChild = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Please enter your child’s first name or nickname.');
      return;
    }

    setSaving(true);
    const res = await addChildSubProfile(family, consent, {
      name,
      dateOfBirth,
      currentClassLevel,
    });
    setSaving(false);

    if (res.error || !res.child) {
      setError(res.error || 'Could not save child profile.');
      return;
    }

    setName('');
    onChildAdded(res.child);
  };

  const namedChildrenList = childrenList.filter((c) => c.name.trim() !== '');
  const activeChild =
    namedChildrenList.find((c) => c.id === selectedChildId) ||
    namedChildrenList[0] ||
    null;

  const consentDate = formatDisplayDate(consent.consentedAt);
  const consentVersion =
    consent.consentVersion?.match(/^v\d+(?:\.\d+)*/i)?.[0] || consent.consentVersion;

  return (
    <div className="min-h-[calc(100vh-72px)] bg-[var(--bg-canvas)] py-10 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Consent Confirmation Banner */}
        <div className="mb-6 gs-card p-3.5 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--accent-teal)]" />
            <span className="font-semibold text-[var(--text-main)]">
              Parental consent recorded
            </span>
          </div>
          {(consentDate || consentVersion) && (
            <span>
              {consentDate ? `Consent recorded on ${consentDate}` : 'Consent recorded'}
              {consentVersion ? ` (version ${consentVersion})` : ''}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Add Child Form */}
          <div className="lg:col-span-7 gs-card rounded-2xl p-6 sm:p-8">
            <p className="text-xs font-semibold text-[var(--accent-teal)] mb-1.5">
              {t.children.kicker}
            </p>
            <h1 className="font-display text-2xl font-bold text-[var(--text-main)] mb-2">
              {t.children.title}
            </h1>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed mb-6">
              {t.children.subtitle}
            </p>

            {error && (
              <div
                role="alert"
                className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleAddChild} className="space-y-5">
              <div>
                <label
                  htmlFor="child-name-input"
                  className="block text-sm font-semibold text-[var(--text-main)] mb-2"
                >
                  {t.children.nameLabel}
                </label>
                <input
                  id="child-name-input"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.children.namePlaceholder}
                  className="gs-input w-full min-h-[48px] px-4 py-2.5 rounded-xl text-base"
                />
              </div>

              <div>
                <label
                  htmlFor="child-dob-input"
                  className="block text-sm font-semibold text-[var(--text-main)] mb-2"
                >
                  {t.children.dobLabel}
                </label>
                <div className="relative">
                  <Calendar className="w-5 h-5 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="child-dob-input"
                    type="date"
                    required
                    max={new Date().toISOString().split('T')[0]}
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className="gs-input w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-xl font-mono tabular-nums text-base"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="child-class-select"
                  className="block text-sm font-semibold text-[var(--text-main)] mb-2"
                >
                  {t.children.classLevelLabel}
                </label>
                <div className="relative">
                  <GraduationCap className="w-5 h-5 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    id="child-class-select"
                    value={currentClassLevel}
                    onChange={(e) => setCurrentClassLevel(e.target.value)}
                    className="gs-input w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-xl text-base"
                  >
                    {NIOS_CLASS_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="gs-btn-outline w-full min-h-[50px] px-5 py-3 rounded-xl disabled:opacity-60 font-semibold text-base flex items-center justify-center gap-2 cursor-pointer"
              >
                <UserPlus className="w-4 h-4 text-[var(--accent-teal)]" />
                <span>{saving ? 'Saving...' : t.children.addChildButton}</span>
              </button>
            </form>
          </div>

          {/* Right Column: Saved Child Profiles & Continue CTA */}
          <div className="lg:col-span-5 gs-card rounded-2xl p-6 sm:p-7">
            <h2 className="font-display text-lg font-bold text-[var(--text-main)] mb-4">
              {t.children.savedChildrenTitle} ({namedChildrenList.length})
            </h2>

            {namedChildrenList.length === 0 ? (
              <div className="p-6 rounded-xl bg-[var(--bg-canvas)] border border-dashed border-[var(--border-subtle)] text-center">
                <p className="text-sm text-[var(--text-muted)]">
                  Add a kid profile on the left to unlock the 10-question schedule &amp; readiness check.
                </p>
              </div>
            ) : (
              <div className="space-y-3 mb-6">
                {namedChildrenList.map((child) => {
                  const isSelected = activeChild?.id === child.id;
                  return (
                    <div
                      key={child.id}
                      onClick={() => onSelectChildForQuiz(child)}
                      className={`p-4 rounded-xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#F0FDFA] border-[var(--accent-teal)] shadow-2xs'
                          : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display font-bold text-[var(--text-main)] text-base">
                          {child.name}
                        </span>
                        <CheckCircle2
                          className={`w-5 h-5 ${
                            isSelected ? 'text-[var(--accent-teal)]' : 'text-slate-300'
                          }`}
                        />
                      </div>
                      <p className="text-xs text-[var(--text-muted)] mt-1">
                        {child.currentClassLevel}
                      </p>
                      {child.dateOfBirth && (
                        <p className="text-xs text-[var(--text-muted)] mt-0.5">
                          DOB: {formatDisplayDate(child.dateOfBirth)}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {activeChild && (
              <button
                type="button"
                onClick={() => onSelectChildForQuiz(activeChild)}
                className="gs-btn-primary w-full min-h-[52px] px-5 py-3.5 rounded-xl font-semibold text-base flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>
                  {t.children.continueToQuizButton} for {activeChild.name}
                </span>
                <ArrowRight className="w-5 h-5 shrink-0" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
