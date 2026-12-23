import { useEffect, useState } from 'react';
import { Delete, Fingerprint, Lock } from 'lucide-react';
import { sha256Hex } from '../lib/crypto';
import type { ScreenId } from '../types';

interface PinLockScreenProps {
  pinHash: string;
  localPin: string;
  bioEnabled: boolean;
  onUnlock: () => void;
  onSwitchAccount: () => void;
  onNavigate: (screen: ScreenId) => void;
}

const KEY_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export function PinLockScreen({
  pinHash,
  localPin,
  bioEnabled,
  onUnlock,
  onSwitchAccount,
  onNavigate,
}: PinLockScreenProps) {
  const [entered, setEntered] = useState('');
  const [error, setError] = useState('');
  const [shaking, setShaking] = useState(false);

  const verifyPin = async (candidate: string) => {
    const hash = await sha256Hex(candidate);
    const matchesCloud = Boolean(pinHash) && hash === pinHash;
    const matchesLocal = Boolean(localPin) && candidate === localPin;

    if (matchesCloud || matchesLocal) {
      window.setTimeout(onUnlock, 100);
    } else {
      setError('Incorrect PIN. Try again.');
      setShaking(true);
      window.setTimeout(() => {
        setEntered('');
        setShaking(false);
      }, 360);
    }
  };

  const appendDigit = (digit: string) => {
    setEntered((prev) => {
      if (prev.length >= 4) return prev;
      const next = prev + digit;
      setError('');
      if (next.length === 4) {
        void verifyPin(next);
      }
      return next;
    });
  };

  const handleBackspace = () => {
    setError('');
    setEntered((prev) => prev.slice(0, -1));
  };

  const handleBiometric = async () => {
    if (!bioEnabled) return;
    if (
      typeof window !== 'undefined' &&
      'PublicKeyCredential' in window &&
      typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
    ) {
      try {
        const available =
          await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
        if (!available) {
          setError('Biometric unlock requires a fingerprint-enabled Android device. Enter your 4-digit PIN.');
          return;
        }
        setError('Native fingerprint prompt is enabled inside the Android APK. Enter your 4-digit PIN here.');
      } catch {
        setError('Enter your 4-digit PIN to unlock.');
      }
    } else {
      setError('Biometric prompt runs inside the Android APK. Enter your 4-digit PIN here.');
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) {
        appendDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <div className="min-h-screen flex flex-col justify-between bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface px-6 py-8">
      <div className="w-full max-w-sm mx-auto flex-1 flex flex-col justify-between">
        <header className="flex flex-col items-center text-center gap-2.5 pt-6">
          <span className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container">
            <Lock className="w-7 h-7" />
          </span>
          <h1 className="font-headline text-2xl font-bold text-light-on-surface dark:text-dark-on-surface">
            Enter App PIN
          </h1>
          <p className="font-body text-xs sm:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Self Attendance Pro is locked to protect your records
          </p>
        </header>

        <main className="flex flex-col items-center gap-7 my-auto py-8">
          <div
            className={`flex items-center justify-center gap-4 ${shaking ? 'animate-sap-shake' : ''}`}
            aria-label={`PIN progress: ${entered.length} of 4 digits entered`}
          >
            {[0, 1, 2, 3].map((idx) => {
              const filled = idx < entered.length;
              return (
                <span
                  key={idx}
                  className={`w-4 h-4 rounded-full border-2 transition-colors ${
                    error && shaking
                      ? 'border-light-error dark:border-dark-error bg-light-error dark:bg-dark-error'
                      : filled
                        ? 'border-light-primary dark:border-dark-primary bg-light-primary dark:bg-dark-primary'
                        : 'border-light-primary dark:border-dark-primary bg-transparent'
                  }`}
                />
              );
            })}
          </div>

          <div className="min-h-[32px] text-center px-2">
            {error && (
              <p role="alert" className="font-body text-xs text-light-error dark:text-dark-error font-medium">
                {error}
              </p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3.5 w-full max-w-[272px]">
            {KEY_DIGITS.map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => appendDigit(digit)}
                className="h-16 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-headline text-xl font-bold text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high active:scale-95 tabular-nums"
              >
                {digit}
              </button>
            ))}

            <button
              type="button"
              onClick={handleBiometric}
              disabled={!bioEnabled}
              aria-label="Unlock with fingerprint"
              className={`h-16 rounded-full border flex items-center justify-center active:scale-95 ${
                bioEnabled
                  ? 'bg-light-surface-container-low dark:bg-dark-surface-container-high border-light-outline-variant dark:border-dark-outline-variant text-light-primary dark:text-dark-primary hover:border-light-primary dark:hover:border-dark-primary'
                  : 'bg-light-surface-container-low/50 dark:bg-dark-surface-container/50 border-light-outline-variant/50 dark:border-dark-outline-variant/50 text-light-outline dark:text-dark-outline cursor-not-allowed'
              }`}
            >
              <Fingerprint className="w-6 h-6" />
            </button>

            <button
              type="button"
              onClick={() => appendDigit('0')}
              className="h-16 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-headline text-xl font-bold text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high active:scale-95 tabular-nums"
            >
              0
            </button>

            <button
              type="button"
              onClick={handleBackspace}
              aria-label="Delete digit"
              className="h-16 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary active:scale-95"
            >
              <Delete className="w-5 h-5" />
            </button>
          </div>
        </main>

        <footer className="flex items-center justify-between gap-4 pt-4">
          <button
            type="button"
            onClick={onSwitchAccount}
            className="font-label text-xs font-semibold text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap"
          >
            Switch Account
          </button>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="font-label text-xs font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline whitespace-nowrap"
          >
            Forgot PIN? Sign in again
          </button>
        </footer>
      </div>
    </div>
  );
}
