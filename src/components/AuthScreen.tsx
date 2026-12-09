import React, { useState, useEffect } from 'react';
import {
  Mail,
  Lock,
  KeyRound,
  User,
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Phone,
  MapPin,
  UserPlus,
  LayoutDashboard,
  LogOut,
  Save,
  Building2,
  Compass,
  Users,
} from 'lucide-react';
import { TranslationStrings } from '../i18n/translations.ts';
import {
  fetchOtpProviderConfig,
  sendParentEmailOtp,
  verifyParentBrevoOtp,
  sendPasswordResetOtp,
  verifyPasswordResetOtp,
  resetAccountPassword,
  authenticateParentAccount,
  updateParentUserProfile,
  FamilyProfile,
  ChildProfile,
  OtpProviderConfig,
} from '../lib/api/index.ts';
import { lookupIndianPincode } from '../lib/pincodeApi.ts';
import { ParentIdVerificationCard } from './ParentIdVerificationCard.tsx';
import { formatDisplayDate } from '../lib/displayText.ts';

interface AuthScreenProps {
  t: TranslationStrings;
  isLoggedIn?: boolean;
  family?: FamilyProfile | null;
  childrenList?: ChildProfile[];
  onAuthenticated: (family: FamilyProfile) => void;
  onProfileUpdated?: (family: FamilyProfile) => void;
  onOpenDashboard?: () => void;
  onOpenAddKid?: () => void;
  onStartQuiz?: () => void;
  onSignOut?: () => void;
  onSwitchToTutorAuth?: () => void;
  onBackToLanding: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  t,
  isLoggedIn = false,
  family,
  childrenList = [],
  onAuthenticated,
  onProfileUpdated,
  onOpenDashboard,
  onOpenAddKid,
  onStartQuiz,
  onSignOut,
  onSwitchToTutorAuth,
  onBackToLanding,
}) => {
  const [authMode, setAuthMode] = useState<'login' | 'signup' | 'reset'>('login');
  const [parentName, setParentName] = useState('');
  const [phone, setPhone] = useState('');

  // Full Address & PIN-code-driven Neighbourhood state for Sign-Up
  const [addressLine, setAddressLine] = useState('');
  const [pincode, setPincode] = useState('');
  const [neighbourhoodOptions, setNeighbourhoodOptions] = useState<string[]>([]);
  const [neighbourhood, setNeighbourhood] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pincodeLookupStatus, setPincodeLookupStatus] = useState<string | null>(null);
  const [lookingUpPin, setLookingUpPin] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpSentToEmail, setOtpSentToEmail] = useState<string | null>(null);
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [otpVerificationToken, setOtpVerificationToken] = useState<string | null>(null);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpConfig, setOtpConfig] = useState<OtpProviderConfig | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchOtpProviderConfig().then((cfg) => {
      if (active) setOtpConfig(cfg);
    });
    return () => {
      active = false;
    };
  }, []);

  // Editable profile state when logged in (`Parent Account` view)
  const [editName, setEditName] = useState(family?.fullName || '');
  const [editPhone, setEditPhone] = useState(family?.phone || '');
  const [editAddressLine, setEditAddressLine] = useState(
    family?.addressLine || ''
  );
  const [editPincode, setEditPincode] = useState(family?.pincode || '');
  const [editNeighbourhoodOptions, setEditNeighbourhoodOptions] = useState<
    string[]
  >(family?.neighbourhood ? [family.neighbourhood] : []);
  const [editNeighbourhood, setEditNeighbourhood] = useState(
    family?.neighbourhood || ''
  );
  const [editCity, setEditCity] = useState(family?.cityName || '');
  const [editStateName, setEditStateName] = useState(family?.stateName || '');
  const [editPincodeStatus, setEditPincodeStatus] = useState<string | null>(
    null
  );
  const [lookingUpEditPin, setLookingUpEditPin] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedMsg, setProfileSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (family) {
      setEditName(family.fullName || family.email.split('@')[0]);
      setEditPhone(family.phone || '');
      setEditAddressLine(family.addressLine || '');
      const famPin = family.pincode || '';
      setEditPincode(famPin);
      setEditNeighbourhood(family.neighbourhood || '');
      setEditNeighbourhoodOptions(family.neighbourhood ? [family.neighbourhood] : []);
      setEditCity(family.cityName || '');
      setEditStateName(family.stateName || '');

      if (/^\d{6}$/.test(famPin)) {
        lookupIndianPincode(famPin).then((res) => {
          if (res.data && res.data.neighbourhoods.length > 0) {
            const merged = Array.from(
              new Set([
                ...(family.neighbourhood ? [family.neighbourhood] : []),
                ...res.data.neighbourhoods,
              ])
            );
            setEditNeighbourhoodOptions(merged);
          }
        });
      }
    }
  }, [family]);

  // Automatic PIN Code Lookup for Sign-Up form whenever `pincode` reaches 6 digits
  const handleSignupPincodeChange = async (rawVal: string) => {
    const cleanPin = rawVal.replace(/\D/g, '').slice(0, 6);
    setPincode(cleanPin);

    if (cleanPin.length === 6) {
      setLookingUpPin(true);
      setPincodeLookupStatus('Looking up your area…');
      const res = await lookupIndianPincode(cleanPin);
      setLookingUpPin(false);

      if (res.data) {
        setCity(res.data.city);
        setStateName(res.data.state);
        setNeighbourhoodOptions(res.data.neighbourhoods);
        setNeighbourhood(res.data.neighbourhoods[0] || '');
        setPincodeLookupStatus(
          `${res.data.city}, ${res.data.state}: pick your neighbourhood below`
        );
      } else if (res.error) {
        setPincodeLookupStatus(res.error);
      }
    } else {
      setPincodeLookupStatus(null);
    }
  };

  // Automatic PIN Code Lookup for Logged-In Parent Account form whenever `editPincode` reaches 6 digits
  const handleEditPincodeChange = async (rawVal: string) => {
    const cleanPin = rawVal.replace(/\D/g, '').slice(0, 6);
    setEditPincode(cleanPin);

    if (cleanPin.length === 6) {
      setLookingUpEditPin(true);
      setEditPincodeStatus('Looking up your area…');
      const res = await lookupIndianPincode(cleanPin);
      setLookingUpEditPin(false);

      if (res.data) {
        setEditCity(res.data.city);
        setEditStateName(res.data.state);
        setEditNeighbourhoodOptions(res.data.neighbourhoods);
        setEditNeighbourhood(res.data.neighbourhoods[0] || '');
        setEditPincodeStatus(
          `${res.data.city}, ${res.data.state}: pick your neighbourhood below`
        );
      } else if (res.error) {
        setEditPincodeStatus(res.error);
      }
    } else {
      setEditPincodeStatus(null);
    }
  };

  // 60-second resend timer for OTP
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const cleanEmailNormalized = email.trim().toLowerCase();
  const isCurrentEmailVerified =
    Boolean(verifiedEmail) &&
    verifiedEmail === cleanEmailNormalized &&
    Boolean(otpVerificationToken);

  const handleEmailChange = (val: string) => {
    setEmail(val);
    const nextClean = val.trim().toLowerCase();
    if (verifiedEmail && verifiedEmail !== nextClean) {
      setVerifiedEmail(null);
      setOtpVerificationToken(null);
      setOtpSentToEmail(null);
      setOtpCode('');
    }
  };

  const resetOtpVerificationState = () => {
    setVerifiedEmail(null);
    setOtpVerificationToken(null);
    setOtpSentToEmail(null);
    setOtpCode('');
  };

  const switchAuthMode = (nextMode: 'login' | 'signup' | 'reset') => {
    setAuthMode(nextMode);
    setError(null);
    setInfoBanner(null);
    setPassword('');
    setConfirmPassword('');
    resetOtpVerificationState();
  };

  const handleRequestOtp = async () => {
    if ((authMode !== 'signup' && authMode !== 'reset') || cooldown > 0 || sendingOtp) {
      return;
    }
    setError(null);
    setInfoBanner(null);

    if (authMode === 'signup') {
      const trimmedName = parentName.trim();
      if (!trimmedName) {
        setError('Please enter your full name first so your verification email is addressed to you.');
        return;
      }
    }

    if (!cleanEmailNormalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmailNormalized)) {
      setError('Please enter a valid parent email address first.');
      return;
    }

    setSendingOtp(true);
    const res =
      authMode === 'reset'
        ? await sendPasswordResetOtp('parent', cleanEmailNormalized)
        : await sendParentEmailOtp(cleanEmailNormalized, {
            parentName: parentName.trim(),
            mode: 'signup',
          });
    setSendingOtp(false);

    if (res.error) {
      if (res.retryAfterSeconds) {
        setCooldown(res.retryAfterSeconds);
      }
      setError(res.error);
      return;
    }

    setVerifiedEmail(null);
    setOtpVerificationToken(null);
    setCooldown(60);

    setOtpSentToEmail(cleanEmailNormalized);
    setOtpCode('');
    setInfoBanner(
      authMode === 'reset'
        ? `A 6-digit password reset OTP has been emailed to ${res.maskedEmail || cleanEmailNormalized}. Check your inbox (and spam folder) and enter it below.`
        : `A 6-digit verification OTP has been emailed to ${res.maskedEmail || cleanEmailNormalized}. Check your inbox (and spam folder) and enter it below to confirm your email.`
    );
  };

  const handleVerifyOtp = async () => {
    setError(null);
    setInfoBanner(null);
    if (!cleanEmailNormalized || !cleanEmailNormalized.includes('@')) {
      setError('Please enter your email address first.');
      return;
    }
    if (otpCode.length !== 6) {
      setError('Please enter the 6-digit OTP sent to your email.');
      return;
    }

    setVerifyingOtp(true);
    const res =
      authMode === 'reset'
        ? await verifyPasswordResetOtp('parent', cleanEmailNormalized, otpCode)
        : await verifyParentBrevoOtp(cleanEmailNormalized, otpCode);
    setVerifyingOtp(false);

    if (!res.verified || !res.verificationToken) {
      setVerifiedEmail(null);
      setOtpVerificationToken(null);
      setError(res.error || 'Incorrect or expired OTP. Please try again.');
      return;
    }

    setVerifiedEmail(cleanEmailNormalized);
    setOtpVerificationToken(res.verificationToken);
    setInfoBanner(
      authMode === 'reset'
        ? `Reset OTP confirmed (${cleanEmailNormalized}). Enter your new password below.`
        : `Email confirmed (${cleanEmailNormalized}). You can now complete your sign-up.`
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoBanner(null);

    if (authMode === 'reset') {
      if (!isCurrentEmailVerified && otpCode.length !== 6) {
        setError(
          'Please send the 6-digit reset OTP to your email and confirm it first.'
        );
        return;
      }
      if (password.trim().length < 6) {
        setError('Please choose a new password of at least 6 characters.');
        return;
      }
      if (password.trim() !== confirmPassword.trim()) {
        setError('New password and confirm password do not match.');
        return;
      }

      setLoading(true);
      const res = await resetAccountPassword({
        accountType: 'parent',
        email: cleanEmailNormalized,
        newPassword: password,
        otpCode,
        otpVerificationToken: isCurrentEmailVerified
          ? otpVerificationToken || undefined
          : undefined,
      });
      setLoading(false);

      if (!res.ok) {
        setError(res.error || 'Could not reset parent account password.');
        return;
      }

      setAuthMode('login');
      setPassword('');
      setConfirmPassword('');
      resetOtpVerificationState();
      setInfoBanner(
        `Password updated for ${cleanEmailNormalized}. Sign in below with your new password.`
      );
      return;
    }

    if (authMode === 'signup') {
      if (!parentName.trim()) {
        setError('Please enter your full name to create your parent account.');
        return;
      }
      if (!/^\d{6}$/.test(pincode.trim())) {
        setError('Please enter a valid 6-digit PIN code so we can load your neighbourhood.');
        return;
      }
      if (!isCurrentEmailVerified && otpCode.length !== 6) {
        setError(
          'Please send the 6-digit OTP to your email and confirm it before signing up.'
        );
        return;
      }
    }

    setLoading(true);
    const res = await authenticateParentAccount({
      mode: authMode,
      email: cleanEmailNormalized,
      password,
      otpCode: authMode === 'signup' ? otpCode : undefined,
      otpVerificationToken:
        authMode === 'signup' && isCurrentEmailVerified
          ? otpVerificationToken || undefined
          : undefined,
      parentName: authMode === 'signup' ? parentName.trim() : undefined,
      phone,
      addressLine,
      pincode,
      neighbourhood,
      city,
      state: stateName,
    });
    setLoading(false);

    if (res.error || !res.family) {
      setError(res.error || 'Could not authenticate. Please check your details.');
      return;
    }

    onAuthenticated(res.family);
  };

  const handleSaveProfileChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!family) return;
    setError(null);
    setProfileSavedMsg(null);
    setSavingProfile(true);
    const res = await updateParentUserProfile({
      email: family.email,
      fullName: editName,
      phone: editPhone,
      addressLine: editAddressLine,
      pincode: editPincode,
      neighbourhood: editNeighbourhood,
      city: editCity,
      state: editStateName,
    });
    setSavingProfile(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    if (res.family && onProfileUpdated) {
      onProfileUpdated(res.family);
    }
    setProfileSavedMsg('Your details have been saved.');
  };

  // ============================================================================
  // LOGGED-IN PARENT ACCOUNT VIEW (Never shows Login / Sign-Up modal when logged in)
  // ============================================================================
  if (isLoggedIn && family) {
    const namedKids = childrenList.filter((c) => c.name.trim() !== '');
    const activeArea = editNeighbourhood || family.neighbourhood || '';
    const activePin = editPincode || family.pincode || '';
    const accountSummary = [family.email, [activeArea, activePin].filter(Boolean).join(', ')]
      .filter(Boolean)
      .join(' · ');

    return (
      <div className="gs-clay min-h-[calc(100vh-72px)] bg-[var(--bg-canvas)] py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Top Status Banner */}
          <div className="gs-card rounded-2xl p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[var(--border-subtle)]">
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--accent-teal)] mb-1">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Signed in as parent</span>
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-main)]">
                  {family.fullName || family.email}
                </h1>
                <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
                  {accountSummary}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {onOpenDashboard && (
                  <button
                    type="button"
                    onClick={onOpenDashboard}
                    className="gs-btn-primary min-h-[44px] px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm flex items-center gap-2 cursor-pointer"
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    <span>Open Full Family Dashboard</span>
                  </button>
                )}
                {onSignOut && (
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="gs-btn-outline min-h-[44px] px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm text-red-700 hover:bg-red-50 flex items-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{t.nav.signOut}</span>
                  </button>
                )}
              </div>
            </div>

            {error && (
              <div className="mt-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {profileSavedMsg && (
              <div className="mt-5 p-3.5 rounded-xl bg-[var(--accent-teal-soft)] border border-[var(--accent-teal)]/30 text-[var(--text-main)] text-xs sm:text-sm flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[var(--accent-teal)] shrink-0" />
                <span>{profileSavedMsg}</span>
              </div>
            )}

            {/* Parent Personal & Full Address Details Form */}
            <form onSubmit={handleSaveProfileChanges} className="mt-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-[var(--text-main)] flex items-center gap-2">
                  <User className="w-4 h-4 text-[var(--accent-teal)]" />
                  <span>Your Profile &amp; Address</span>
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="acct-fullname"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Full Name
                  </label>
                  <input
                    id="acct-fullname"
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="gs-input w-full min-h-[44px] px-3.5 py-2 rounded-xl text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="acct-phone"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Phone / WhatsApp
                  </label>
                  <input
                    id="acct-phone"
                    type="tel"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="gs-input w-full min-h-[44px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-sm"
                  />
                </div>
              </div>

              {/* Street / Building Address Line */}
              <div>
                <label
                  htmlFor="acct-address-line"
                  className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                >
                  Building / Society / Street Address
                </label>
                <input
                  id="acct-address-line"
                  type="text"
                  value={editAddressLine}
                  onChange={(e) => setEditAddressLine(e.target.value)}
                  placeholder="e.g., Flat no., Building, Street"
                  className="gs-input w-full min-h-[44px] px-3.5 py-2 rounded-xl text-sm"
                />
              </div>

              {/* PIN Code + Neighbourhood Dropdown + City + State */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label
                    htmlFor="acct-pincode"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    6-Digit PIN Code
                  </label>
                  <input
                    id="acct-pincode"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={editPincode}
                    onChange={(e) => handleEditPincodeChange(e.target.value)}
                    placeholder="6-digit PIN"
                    className="gs-input w-full min-h-[44px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-sm"
                  />
                </div>

                <div className="sm:col-span-1">
                  <label
                    htmlFor="acct-neighbourhood"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Neighbourhood (by PIN)
                  </label>
                  <select
                    id="acct-neighbourhood"
                    value={editNeighbourhood}
                    onChange={(e) => setEditNeighbourhood(e.target.value)}
                    className="gs-input w-full min-h-[44px] px-3 py-2 rounded-xl text-sm bg-white"
                  >
                    {editNeighbourhoodOptions.length === 0 && (
                      <option value="">Enter your PIN code first</option>
                    )}
                    {editNeighbourhoodOptions.map((area) => (
                      <option key={area} value={area}>
                        {area}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="acct-city"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    City
                  </label>
                  <input
                    id="acct-city"
                    type="text"
                    value={editCity}
                    onChange={(e) => setEditCity(e.target.value)}
                    className="gs-input w-full min-h-[44px] px-3.5 py-2 rounded-xl text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="acct-state"
                    className="block text-xs font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    State
                  </label>
                  <input
                    id="acct-state"
                    type="text"
                    value={editStateName}
                    onChange={(e) => setEditStateName(e.target.value)}
                    className="gs-input w-full min-h-[44px] px-3.5 py-2 rounded-xl text-sm"
                  />
                </div>
              </div>

              {(lookingUpEditPin || editPincodeStatus) && (
                <div className="text-xs text-[var(--accent-teal)] flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 shrink-0" />
                  <span>{editPincodeStatus}</span>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="gs-btn-outline min-h-[42px] px-4 py-2 rounded-xl font-semibold text-xs sm:text-sm flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4 text-[var(--accent-teal)]" />
                  <span>
                    {savingProfile
                      ? 'Saving...'
                      : 'Update Address & Neighbourhood'}
                  </span>
                </button>
              </div>
            </form>
          </div>

          {/* Identity verification (Government ID reviewed by GharShala Admin) */}
          <ParentIdVerificationCard />

          {/* Linked Kids */}
          <div className="gs-card rounded-2xl p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
              <div>
                <h2 className="font-display text-xl font-bold text-[var(--text-main)] flex items-center gap-2">
                  <Users className="w-5 h-5 text-[var(--accent-teal)]" />
                  <span>Linked Kids</span>
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {onOpenAddKid && (
                  <button
                    type="button"
                    onClick={onOpenAddKid}
                    className="gs-btn-outline min-h-[42px] px-4 py-2 rounded-xl font-semibold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4 text-[var(--accent-teal)]" />
                    <span>+ Add Kid Profile</span>
                  </button>
                )}
              </div>
            </div>

            {namedKids.length === 0 ? (
              <div className="p-6 rounded-xl bg-[var(--bg-canvas)] border border-dashed border-[var(--border-subtle)] text-center">
                <p className="text-sm text-[var(--text-muted)]">
                  No kids added yet. Click <strong>+ Add Kid Profile</strong> to
                  add your child.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {namedKids.map((kid) => (
                  <div
                    key={kid.id}
                    className="gs-subcard p-4 rounded-xl flex flex-col justify-between gap-2.5"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-display font-bold text-base text-[var(--text-main)]">
                          {kid.name}
                        </span>
                        {kid.ageYears ? (
                          <span className="text-xs font-semibold text-[var(--accent-teal)]">
                            Age {kid.ageYears} yrs
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs text-[var(--text-muted)] mt-1">
                        {kid.currentClassLevel}
                      </p>
                    </div>

                    {kid.dateOfBirth && (
                      <div className="pt-2 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)] flex items-center justify-between">
                        <span>DOB: {formatDisplayDate(kid.dateOfBirth)}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-72px)] bg-[var(--bg-canvas)] flex items-center justify-center px-4 py-10">
      {/* Single Unified Login & Sign Up Card */}
      <div className="w-full max-w-xl gs-card rounded-2xl p-6 sm:p-8">
        {/* Card Header */}
        <div className="mb-6 text-center sm:text-left">
          <p className="text-xs font-semibold text-[var(--accent-teal)] tracking-wide mb-1">
            GharShalaHub · Mumbai Parent Portal
          </p>
          <h1 className="font-display text-2xl font-bold text-[var(--text-main)]">
            {authMode === 'login'
              ? 'Parent Login'
              : authMode === 'reset'
                ? 'Reset Parent Password'
                : 'Create Parent Account & Verify Email'}
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1 leading-relaxed">
            {authMode === 'login'
              ? 'Sign in to your existing parent account using your registered email address and password.'
              : authMode === 'reset'
                ? "We'll email you a 6-digit code to verify it's you, then you can set a new password."
                : 'Create your parent account. Enter your details and PIN code, then verify your email with a 6-digit code.'}
          </p>
        </div>

        {/* Single Unified Mode Switcher: Login vs Sign Up */}
        <div
          role="tablist"
          aria-label="Authentication Mode"
          className="grid grid-cols-2 gap-1.5 p-1.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] mb-6"
        >
          <button
            type="button"
            role="tab"
            aria-selected={authMode === 'login' || authMode === 'reset'}
            onClick={() => switchAuthMode('login')}
            className={`min-h-[42px] rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              authMode === 'login' || authMode === 'reset'
                ? 'bg-[var(--accent-teal)] text-white shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            Login (Existing Parent)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={authMode === 'signup'}
            onClick={() => switchAuthMode('signup')}
            className={`min-h-[42px] rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              authMode === 'signup'
                ? 'bg-[var(--accent-teal)] text-white shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            Sign Up (New Parent)
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {infoBanner && (
          <div className="mb-5 p-3.5 rounded-xl bg-[var(--accent-teal-soft)] border border-[var(--accent-teal)]/25 text-[var(--text-main)] text-xs leading-relaxed">
            {infoBanner}
          </div>
        )}

        {/* Unified Form: Full Address + PIN Lookup + Email + Password + 6-Digit OTP */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {authMode === 'signup' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="parent-name-input"
                    className="block text-xs sm:text-sm font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Parent / Guardian Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="parent-name-input"
                      type="text"
                      required
                      value={parentName}
                      onChange={(e) => setParentName(e.target.value)}
                      placeholder="Enter your full name"
                      className="gs-input w-full min-h-[46px] pl-10 pr-3 py-2 rounded-xl text-xs sm:text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="parent-phone-input"
                    className="block text-xs sm:text-sm font-semibold text-[var(--text-main)] mb-1.5"
                  >
                    Phone / WhatsApp Number
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="parent-phone-input"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98201 44510"
                      className="gs-input w-full min-h-[46px] pl-10 pr-3 py-2 rounded-xl font-mono tabular-nums text-xs sm:text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Full Street / Building Address */}
              <div>
                <label
                  htmlFor="parent-address-input"
                  className="block text-xs sm:text-sm font-semibold text-[var(--text-main)] mb-1.5"
                >
                  Street / Building / Society Address
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="parent-address-input"
                    type="text"
                    required
                    value={addressLine}
                    onChange={(e) => setAddressLine(e.target.value)}
                    placeholder="e.g., Flat no., Building, Street"
                    className="gs-input w-full min-h-[46px] pl-10 pr-4 py-2 rounded-xl text-xs sm:text-sm"
                  />
                </div>
              </div>

              {/* 6-Digit PIN Code + Dynamic Neighbourhood Dropdown (from PIN Code API) */}
              <div className="p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--text-main)] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
                    <span>Location &amp; Neighbourhood</span>
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Auto-fills from your PIN code
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="parent-pincode-input"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1"
                    >
                      6-Digit PIN Code
                    </label>
                    <input
                      id="parent-pincode-input"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={6}
                      required
                      value={pincode}
                      onChange={(e) => handleSignupPincodeChange(e.target.value)}
                      placeholder="6-digit PIN"
                      className="gs-input w-full min-h-[44px] px-3.5 py-2 rounded-xl font-mono tabular-nums text-sm"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="parent-neighbourhood-select"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1"
                    >
                      Neighbourhood / Area (Based on PIN)
                    </label>
                    <select
                      id="parent-neighbourhood-select"
                      value={neighbourhood}
                      onChange={(e) => setNeighbourhood(e.target.value)}
                      className="gs-input w-full min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm bg-white"
                    >
                      {neighbourhoodOptions.length === 0 && (
                        <option value="">Enter your PIN code first</option>
                      )}
                      {neighbourhoodOptions.map((area) => (
                        <option key={area} value={area}>
                          {area}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="parent-city-input"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1"
                    >
                      City
                    </label>
                    <input
                      id="parent-city-input"
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="City"
                      className="gs-input w-full min-h-[42px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="parent-state-input"
                      className="block text-xs font-semibold text-[var(--text-main)] mb-1"
                    >
                      State
                    </label>
                    <input
                      id="parent-state-input"
                      type="text"
                      required
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      placeholder="State"
                      className="gs-input w-full min-h-[42px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm"
                    />
                  </div>
                </div>

                {(lookingUpPin || pincodeLookupStatus) && (
                  <p className="text-[11px] text-[var(--accent-teal)] flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 shrink-0" />
                    <span>{pincodeLookupStatus}</span>
                  </p>
                )}
              </div>
            </>
          )}

          {/* Email Field (+ Send OTP during Sign Up & Password Reset) */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="parent-email-input"
                className="block text-xs sm:text-sm font-semibold text-[var(--text-main)]"
              >
                {t.auth.emailLabel}
              </label>
              {(authMode === 'signup' || authMode === 'reset') &&
                isCurrentEmailVerified && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Email Confirmed</span>
                  </span>
                )}
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="parent-email-input"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => handleEmailChange(e.target.value)}
                  placeholder="parent@gmail.com"
                  className="gs-input w-full min-h-[46px] pl-10 pr-4 py-2 rounded-xl text-sm sm:text-base"
                />
              </div>
              {(authMode === 'signup' || authMode === 'reset') && (
                <button
                  type="button"
                  disabled={
                    cooldown > 0 ||
                    sendingOtp ||
                    !cleanEmailNormalized.includes('@') ||
                    (authMode === 'signup' && !parentName.trim())
                  }
                  onClick={handleRequestOtp}
                  className="gs-btn-outline min-h-[46px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${sendingOtp ? 'animate-spin' : ''}`} />
                  {cooldown > 0 ? (
                    <span className="font-mono tabular-nums">Resend in {cooldown}s</span>
                  ) : sendingOtp ? (
                    <span>Sending OTP...</span>
                  ) : otpSentToEmail === cleanEmailNormalized ? (
                    <span>Resend OTP</span>
                  ) : authMode === 'reset' ? (
                    <span>Send Reset OTP</span>
                  ) : (
                    <span>Send Email OTP</span>
                  )}
                </button>
              )}
            </div>
            {authMode === 'signup' && !parentName.trim() && cleanEmailNormalized.includes('@') && (
              <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                Enter your full name above to enable sending the verification OTP.
              </p>
            )}
            {(authMode === 'signup' || authMode === 'reset') &&
              otpConfig &&
              !otpConfig.deliveryAvailable && (
                <p className="mt-1.5 text-[11px] text-amber-800 leading-relaxed">
                  Email verification is temporarily unavailable. Please try again later.
                </p>
              )}
          </div>

          {/* 6-Digit Email OTP Confirmation Step (Sign Up & Password Reset) */}
          {(authMode === 'signup' || authMode === 'reset') && (
            <div className="p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="parent-otp-input"
                  className="text-xs sm:text-sm font-semibold text-[var(--text-main)]"
                >
                  {authMode === 'reset'
                    ? '6-Digit Password Reset OTP'
                    : '6-Digit Email OTP Confirmation'}
                </label>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {isCurrentEmailVerified
                    ? 'Verified'
                    : authMode === 'reset'
                      ? 'Required before reset'
                      : 'Required before sign-up'}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <KeyRound className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="parent-otp-input"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    required
                    disabled={isCurrentEmailVerified}
                    value={otpCode}
                    onChange={(e) =>
                      setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    placeholder="Enter 6-digit code"
                    className="gs-input w-full min-h-[46px] pl-10 pr-4 py-2 rounded-xl font-mono tabular-nums text-base tracking-[0.28em] disabled:opacity-70"
                  />
                </div>
                <button
                  type="button"
                  disabled={isCurrentEmailVerified || verifyingOtp || otpCode.length !== 6}
                  onClick={handleVerifyOtp}
                  className={`min-h-[46px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
                    isCurrentEmailVerified
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[var(--accent-teal)] text-white hover:opacity-95'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {isCurrentEmailVerified
                      ? 'OTP Verified'
                      : verifyingOtp
                      ? 'Verifying...'
                      : 'Confirm OTP'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Password Field */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="parent-password-input"
                className="block text-xs sm:text-sm font-semibold text-[var(--text-main)]"
              >
                {authMode === 'login'
                  ? 'Password'
                  : authMode === 'reset'
                    ? 'New Password (min. 6 characters)'
                    : 'Create Password (min. 6 characters)'}
              </label>
              {authMode === 'login' && (
                <button
                  type="button"
                  onClick={() => switchAuthMode('reset')}
                  className="text-xs font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              )}
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="parent-password-input"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete={
                  authMode === 'login' ? 'current-password' : 'new-password'
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  authMode === 'reset'
                    ? 'Enter your new password'
                    : 'Enter your password'
                }
                className="gs-input w-full min-h-[46px] pl-10 pr-11 py-2 rounded-xl text-sm sm:text-base"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-main)] p-1 cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {authMode === 'reset' && (
            <div>
              <label
                htmlFor="parent-confirm-password-input"
                className="block text-xs sm:text-sm font-semibold text-[var(--text-main)] mb-1.5"
              >
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="parent-confirm-password-input"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your new password"
                  className="gs-input w-full min-h-[46px] pl-10 pr-4 py-2 rounded-xl text-sm sm:text-base"
                />
              </div>
            </div>
          )}

          {/* Primary Submit CTA */}
          <button
            type="submit"
            disabled={
              loading ||
              ((authMode === 'signup' || authMode === 'reset') &&
                !isCurrentEmailVerified &&
                (otpConfig?.brevoConfigured || otpCode.length !== 6))
            }
            className="gs-btn-primary w-full min-h-[50px] px-5 py-3 rounded-xl disabled:opacity-60 font-semibold text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer mt-2"
          >
            <span>
              {loading
                ? authMode === 'login'
                  ? 'Signing in...'
                  : authMode === 'reset'
                    ? 'Updating Password...'
                    : 'Creating your account...'
                : authMode === 'login'
                ? 'Login & Access Full Family Dashboard'
                : authMode === 'reset'
                ? isCurrentEmailVerified
                  ? 'Reset Password & Return to Login'
                  : 'Verify Reset OTP Above to Continue'
                : isCurrentEmailVerified
                ? 'Complete Sign Up & Access Family Dashboard'
                : 'Verify Email OTP Above to Sign Up'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>

          {authMode === 'reset' && (
            <button
              type="button"
              onClick={() => switchAuthMode('login')}
              className="w-full min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--accent-teal)] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Parent Login</span>
            </button>
          )}
        </form>

        <div className="mt-6 pt-5 border-t border-[var(--border-subtle)] space-y-3">
          <div className="flex items-start gap-2 text-xs text-[var(--text-muted)]">
            <ShieldCheck className="w-4 h-4 text-[var(--accent-teal)] shrink-0 mt-0.5" />
            <p>
              {t.auth.parentOnlyNotice} Your password is stored securely and your
              children&apos;s details stay private to your account.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={onBackToLanding}
              className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--accent-teal)] cursor-pointer"
            >
              ← Back to GharShalaHub overview & FAQs
            </button>
            {onSwitchToTutorAuth && (
              <button
                type="button"
                onClick={onSwitchToTutorAuth}
                className="text-xs font-semibold text-[var(--accent-teal)] hover:underline cursor-pointer"
              >
                Are you a tutor? Go to Tutor Portal →
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
