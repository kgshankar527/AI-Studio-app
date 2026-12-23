import { useState, type FormEvent } from 'react';
import { BadgeCheck, Eye, EyeOff, RefreshCw } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  FIREBASE_AUTH_PROVIDERS_URL,
  refreshEmailVerificationStatus,
  registerWithEmail,
  resendVerificationEmail,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogleForDrive,
  signOutUser,
} from '../lib/firebase';

interface AuthScreenProps {
  pendingVerifyUser: User | null;
  authNotice?: string | null;
  onGoogleSuccess: (user: User, driveToken: string | null) => void;
  onEmailSuccess: (user: User) => void;
}

function formatFirebaseAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('auth/operation-not-allowed')) {
    return 'Email/Password sign-in is not yet enabled in the Firebase Console. Use "Sign in with Google" above, or enable Email/Password under Authentication → Sign-in method.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists. Switch to Sign In.';
  }
  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password')) {
    return 'Invalid email or password. Please try again.';
  }
  if (raw.includes('auth/user-not-found')) {
    return 'No account found for this email. Switch to Register.';
  }
  if (raw.includes('auth/weak-password')) {
    return 'Password must be at least 6 characters.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Sign-in popup was closed before completing.';
  }
  if (raw.includes('auth/popup-blocked')) {
    return 'Popup was blocked by your browser. Please allow popups for this site and try again.';
  }
  return raw;
}

export function AuthScreen({
  pendingVerifyUser,
  authNotice,
  onGoogleSuccess,
  onEmailSuccess,
}: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState(pendingVerifyUser?.email || '');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [alertMsg, setAlertMsg] = useState(authNotice || '');
  const [providerDisabled, setProviderDisabled] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [verifyingUser, setVerifyingUser] = useState<User | null>(pendingVerifyUser);

  const applyAuthError = (err: unknown) => {
    const raw = err instanceof Error ? err.message : String(err);
    setProviderDisabled(raw.includes('auth/operation-not-allowed'));
    setAlertMsg(formatFirebaseAuthError(err));
  };

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setAlertMsg('');
    setProviderDisabled(false);
    setStatusMsg('');
  };

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setAlertMsg('');
    setStatusMsg('');
    try {
      const { user, accessToken } = await signInWithGoogleForDrive();
      onGoogleSuccess(user, accessToken);
    } catch (err) {
      applyAuthError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes('@')) {
      setAlertMsg('Enter your registered email address first to receive a password reset link.');
      return;
    }
    setBusy(true);
    setAlertMsg('');
    setStatusMsg('');
    try {
      await sendPasswordReset(trimmed);
      setStatusMsg(`Password reset email sent to ${trimmed}. Check your inbox.`);
    } catch (err) {
      applyAuthError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes('@')) {
      setAlertMsg('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setAlertMsg('Password must be at least 6 characters.');
      return;
    }

    setBusy(true);
    setAlertMsg('');
    setProviderDisabled(false);
    setStatusMsg('');
    try {
      if (mode === 'register') {
        const user = await registerWithEmail(trimmed, password);
        setVerifyingUser(user);
        setStatusMsg(`Verification link sent to ${trimmed}. Open your inbox and verify before continuing.`);
      } else {
        const user = await signInWithEmail(trimmed, password);
        if (!user.emailVerified) {
          setVerifyingUser(user);
          setStatusMsg(`Please verify ${user.email || trimmed} via the link sent to your email.`);
          return;
        }
        onEmailSuccess(user);
      }
    } catch (err) {
      applyAuthError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleCheckVerified = async () => {
    setBusy(true);
    setAlertMsg('');
    try {
      const updated = await refreshEmailVerificationStatus();
      if (updated && updated.emailVerified) {
        onEmailSuccess(updated);
      } else {
        setAlertMsg('Email is not verified yet. Open the verification link in your inbox and try again.');
      }
    } catch (err) {
      setAlertMsg(formatFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    setBusy(true);
    setAlertMsg('');
    try {
      await resendVerificationEmail();
      setStatusMsg('Verification email resent. Check your inbox or spam folder.');
    } catch (err) {
      setAlertMsg(formatFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCancelVerification = async () => {
    setBusy(true);
    try {
      await signOutUser();
    } catch {
      // Ignore signout errors
    } finally {
      setVerifyingUser(null);
      setStatusMsg('');
      setAlertMsg('');
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface px-4 py-10">
      <div className="w-full max-w-md mx-auto">
        {/* Brand Header */}
        <header className="flex flex-col items-center text-center gap-3 mb-7">
          <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary">
            <BadgeCheck className="w-7 h-7" />
          </span>
          <div>
            <h1 className="font-headline text-2xl font-bold text-light-on-surface dark:text-dark-on-surface">
              Self Attendance Pro
            </h1>
            <p className="font-body text-xs sm:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              Firebase Multi-User Cloud Account &amp; Drive Backup
            </p>
          </div>
        </header>

        {/* Centered Auth Card */}
        <main className="rounded-2xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-6 flex flex-col gap-5">
          {/* Official-Style Sign in with Google Button */}
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={busy}
              className="inline-flex items-center justify-center gap-3 min-h-[46px] w-full px-4 rounded-xl bg-white dark:bg-[#131314] border border-[#747775] dark:border-[#8E918F] text-[#1F1F1F] dark:text-[#E3E3E3] font-label text-sm font-semibold hover:bg-[#F7F8F8] dark:hover:bg-[#1F1F1F] disabled:opacity-60"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              </svg>
              <span>{busy ? 'Connecting...' : 'Sign in with Google'}</span>
            </button>
            <p className="font-body text-xs text-center text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Connects UID-isolated Firestore sync &amp; Google Drive backups
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex-1 border-t border-light-outline-variant dark:border-dark-outline-variant" />
            <span className="font-label text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              or email
            </span>
            <div className="flex-1 border-t border-light-outline-variant dark:border-dark-outline-variant" />
          </div>

          {alertMsg && (
            <div
              role="alert"
              className="p-3 rounded-lg border border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-body text-xs leading-relaxed flex flex-col gap-1.5"
            >
              <span>{alertMsg}</span>
              {providerDisabled && (
                <a
                  href={FIREBASE_AUTH_PROVIDERS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-label font-semibold underline w-fit"
                >
                  Open Firebase Console → Sign-in method
                </a>
              )}
            </div>
          )}

          {statusMsg && (
            <div
              role="status"
              className="p-3 rounded-lg bg-present-container text-on-present-container font-body text-xs leading-relaxed"
            >
              {statusMsg}
            </div>
          )}

          {verifyingUser ? (
            <section
              aria-label="Email Verification"
              className="flex flex-col gap-3 p-4 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant"
            >
              <div>
                <h2 className="font-headline text-base font-bold text-light-on-surface dark:text-dark-on-surface">
                  Verify Your Email
                </h2>
                <p className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                  We sent a Firebase verification link to <strong>{verifyingUser.email}</strong>. Click it in your inbox, then tap Continue.
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleCheckVerified}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] w-full rounded-xl bg-present text-on-present font-label text-xs font-semibold hover:opacity-95 disabled:opacity-60"
              >
                <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
                <span>I&apos;ve Verified — Continue</span>
              </button>
              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleResendVerification}
                  className="font-label text-xs font-semibold text-light-primary dark:text-dark-primary hover:underline"
                >
                  Resend Email
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCancelVerification}
                  className="font-label text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline"
                >
                  Use another account
                </button>
              </div>
            </section>
          ) : (
            <>
              {/* Segmented Mode Tabs */}
              <div
                role="tablist"
                className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => switchMode('login')}
                  className={`min-h-[40px] rounded-lg font-label text-xs sm:text-sm font-semibold transition-colors ${
                    mode === 'login'
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'register'}
                  onClick={() => switchMode('register')}
                  className={`min-h-[40px] rounded-lg font-label text-xs sm:text-sm font-semibold transition-colors ${
                    mode === 'register'
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  Register Email
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
                    Email Address
                  </span>
                  <input
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="worker@gmail.com"
                    className="min-h-[44px] px-3.5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface font-body text-sm focus:border-light-primary focus:outline-none focus:ring-2 focus:ring-light-primary/25"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-xs font-semibold text-light-on-surface dark:text-dark-on-surface">
                    Password
                  </span>
                  <div className="relative flex items-center">
                    <input
                      type={showPwd ? 'text' : 'password'}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full min-h-[44px] pl-3.5 pr-12 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface font-body text-sm focus:border-light-primary focus:outline-none focus:ring-2 focus:ring-light-primary/25"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd((prev) => !prev)}
                      aria-label={showPwd ? 'Hide password' : 'Show password'}
                      className="absolute right-1 inline-flex items-center justify-center w-10 h-10 text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    >
                      {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </label>

                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleForgotPassword}
                    className="font-label text-xs font-semibold text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap"
                  >
                    Forgot password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center justify-center min-h-[46px] w-full px-6 rounded-xl bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-sm font-semibold hover:opacity-95 disabled:opacity-60"
                >
                  {mode === 'login' ? 'Sign In with Email' : 'Create Account & Verify Email'}
                </button>
              </form>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
