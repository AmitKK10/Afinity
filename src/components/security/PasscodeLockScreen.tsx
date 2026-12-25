import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  Lock,
  Delete,
  Fingerprint,
  AlertCircle,
  HelpCircle,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  X,
  AlertTriangle,
} from 'lucide-react';
import { useSecurity } from '../../context/SecurityContext';
import { AfinityLogo } from '../brand/AfinityLogo';
import { cn } from '../../utils/cn';

export const PasscodeLockScreen: React.FC = () => {
  const {
    isLocked,
    passcodeLength,
    unlockWithPasscode,
    unlockWithBiometrics,
    biometricEnabled,
    biometricAvailable,
    hasBiometricCredential,
    isRateLimited,
    lockoutRemainingSeconds,
    emergencyResetPasscode,
  } = useSecurity();

  const [enteredPin, setEnteredPin] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isShaking, setIsShaking] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isBiometricVerifying, setIsBiometricVerifying] = useState<boolean>(false);
  const [isResetDialogOpen, setIsResetDialogOpen] = useState<boolean>(false);
  const [resetConfirmed, setResetConfirmed] = useState<boolean>(false);

  // Trigger PIN verification when all digits are entered
  const handleVerify = useCallback(
    async (pinToVerify: string) => {
      if (isSubmitting || isRateLimited) return;
      setIsSubmitting(true);
      setErrorMsg(null);

      try {
        const result = await unlockWithPasscode(pinToVerify);
        if (!result.success) {
          setErrorMsg(result.error || 'Incorrect PIN');
          setIsShaking(true);
          setEnteredPin('');
          setTimeout(() => setIsShaking(false), 500);
        } else {
          setEnteredPin('');
          setErrorMsg(null);
        }
      } catch (err: any) {
        setErrorMsg('Authentication error. Try again.');
        setIsShaking(true);
        setEnteredPin('');
        setTimeout(() => setIsShaking(false), 500);
      } finally {
        setIsSubmitting(false);
      }
    },
    [unlockWithPasscode, isSubmitting, isRateLimited]
  );

  // Handle Biometric unlock click - EXPLICIT USER TAP ONLY (never automated on mount)
  const handleBiometricClick = useCallback(async () => {
    if (isRateLimited || isSubmitting || isBiometricVerifying) return;
    setIsBiometricVerifying(true);
    setErrorMsg(null);

    try {
      const res = await unlockWithBiometrics();
      if (!res.success) {
        if (res.noCredential) {
          setErrorMsg(
            res.error ||
              `No biometric passkey is registered on this device. Use your ${passcodeLength}-digit passcode or set up biometric unlock in Security Settings.`
          );
        } else {
          setErrorMsg(res.error || 'Biometric verification failed');
        }
      } else {
        setEnteredPin('');
        setErrorMsg(null);
      }
    } catch (err: any) {
      setErrorMsg('Biometric authentication failed. Please enter your passcode.');
    } finally {
      setIsBiometricVerifying(false);
    }
  }, [isRateLimited, isSubmitting, isBiometricVerifying, unlockWithBiometrics, passcodeLength]);

  // Handle digit click or keypress
  const handleDigit = useCallback(
    (digit: string) => {
      if (isRateLimited || isSubmitting) return;
      if (enteredPin.length < passcodeLength) {
        const nextPin = enteredPin + digit;
        setEnteredPin(nextPin);
        setErrorMsg(null);

        if (nextPin.length === passcodeLength) {
          handleVerify(nextPin);
        }
      }
    },
    [enteredPin, passcodeLength, isRateLimited, isSubmitting, handleVerify]
  );

  // Handle backspace
  const handleBackspace = useCallback(() => {
    if (enteredPin.length > 0) {
      setEnteredPin((prev) => prev.slice(0, -1));
      setErrorMsg(null);
    }
  }, [enteredPin]);

  // Physical keyboard listener
  useEffect(() => {
    if (!isLocked) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      } else if (e.key === 'Escape') {
        setEnteredPin('');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLocked, handleDigit, handleBackspace]);

  if (!isLocked) return null;

  return (
    <div
      id="afinity-passcode-lock-screen"
      className="fixed inset-0 z-[9999] bg-[var(--color-bg-base)] text-[var(--color-text-primary)] flex flex-col justify-between items-center px-4 py-8 sm:py-12 select-none overflow-y-auto antialiased"
    >
      {/* Top Header / Branding */}
      <div className="relative z-10 flex flex-col items-center text-center space-y-3 pt-2">
        <AfinityLogo size="md" showWordmark={true} />

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs font-medium text-[var(--color-accent-primary)]">
          <Lock className="w-3.5 h-3.5" />
          <span>Vault Locked</span>
        </div>
      </div>

      {/* Center PIN Display and Feedback */}
      <div className="relative z-10 flex flex-col items-center text-center my-auto py-4 max-w-sm w-full">
        <h2 className="text-xl sm:text-2xl font-bold text-[var(--color-text-primary)] font-heading tracking-tight mb-1">
          Enter Passcode
        </h2>
        <p className="text-xs text-[var(--color-text-muted)] font-normal mb-6">
          Unlock your personal financial command center
        </p>

        {/* PIN Bubble Indicators */}
        <div
          className={cn(
            'flex items-center justify-center gap-4 sm:gap-5 mb-5 transition-transform duration-200',
            isShaking && 'animate-bounce text-[var(--color-negative)]'
          )}
        >
          {Array.from({ length: passcodeLength }).map((_, index) => {
            const isFilled = index < enteredPin.length;
            const isCurrent = index === enteredPin.length;

            return (
              <div
                key={index}
                className={cn(
                  'w-4 h-4 sm:w-5 sm:h-5 rounded-full border-2 transition-all duration-150 flex items-center justify-center',
                  isFilled
                    ? 'bg-[var(--color-accent-primary)] border-[var(--color-accent-primary)] scale-105'
                    : isCurrent
                    ? 'border-[var(--color-accent-primary)] bg-[var(--color-bg-subtle)]'
                    : 'border-[var(--color-border-strong)] bg-[var(--color-bg-subtle)]'
                )}
              >
                {isFilled && (
                  <div className="w-1.5 h-1.5 rounded-full bg-[var(--color-text-inverse)]" />
                )}
              </div>
            );
          })}
        </div>

        {/* Error / Rate Limit Feedback */}
        <div className="min-h-6 h-auto flex items-center justify-center mb-3 px-2 text-center">
          {isRateLimited ? (
            <span className="text-xs font-semibold text-[var(--color-warning)] tabular-nums flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
              <span>Lockout active: {lockoutRemainingSeconds}s remaining</span>
            </span>
          ) : errorMsg ? (
            <span className="text-xs font-medium text-[var(--color-negative)] flex items-center justify-center gap-1.5 leading-snug">
              <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
              <span>{errorMsg}</span>
            </span>
          ) : (
            <span className="text-[11px] text-[var(--color-text-muted)]">
              {passcodeLength}-digit security code
            </span>
          )}
        </div>

        {/* Prominent Biometric Action Button */}
        {biometricAvailable && (
          <button
            type="button"
            id="lock-screen-use-biometrics-btn"
            onClick={handleBiometricClick}
            disabled={isRateLimited || isSubmitting || isBiometricVerifying}
            className={cn(
              'w-full max-w-[280px] mb-4 py-2.5 px-3.5 rounded-xl border transition-colors cursor-pointer flex items-center justify-between group select-none',
              isBiometricVerifying
                ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-accent-primary)] text-[var(--color-accent-primary)]'
                : 'bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-hover)] border-[var(--color-border-default)] hover:border-[var(--color-accent-primary)] text-[var(--color-text-primary)]'
            )}
            title="Authenticate using platform biometric hardware"
          >
            <div className="flex items-center gap-2.5 text-left">
              <div className="p-2 rounded-lg bg-[var(--color-accent-primary-soft)] border border-[var(--color-info-border)] text-[var(--color-accent-primary)]">
                <Fingerprint className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-semibold text-[var(--color-text-primary)] font-heading">
                  {isBiometricVerifying ? 'Scanning Biometrics...' : 'Use Biometrics'}
                </div>
                <p className="text-[11px] text-[var(--color-text-muted)]">
                  Touch ID · Face ID · Windows Hello
                </p>
              </div>
            </div>

            <span
              className={cn(
                'text-[10px] font-semibold px-2 py-0.5 rounded-md border',
                isBiometricVerifying
                  ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)] border-[var(--color-info-border)]'
                  : 'bg-[var(--color-positive-soft)] text-[var(--color-positive)] border-[var(--color-positive-border)]'
              )}
            >
              {isBiometricVerifying ? 'Scanning' : 'Ready'}
            </span>
          </button>
        )}

        {/* Numeric Touch Keypad */}
        <div className="grid grid-cols-3 gap-3 sm:gap-4 w-full max-w-[280px]">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              id={`lock-keypad-${digit}`}
              onClick={() => handleDigit(digit)}
              disabled={isRateLimited || isSubmitting}
              className="h-14 sm:h-16 rounded-2xl bg-slate-900/70 hover:bg-slate-800/90 active:bg-cyan-950 border border-slate-800 hover:border-slate-700 active:border-cyan-500 text-xl font-bold font-mono text-white shadow-md flex items-center justify-center transition-all cursor-pointer disabled:opacity-40 select-none active:scale-95"
            >
              {digit}
            </button>
          ))}

          {/* Biometric Button or Empty Space */}
          {biometricAvailable ? (
            <button
              type="button"
              id="lock-keypad-biometric"
              onClick={handleBiometricClick}
              disabled={isRateLimited || isSubmitting || isBiometricVerifying}
              title="Unlock with Biometrics (Touch ID / Face ID / Windows Hello)"
              className={cn(
                'h-14 sm:h-16 rounded-2xl bg-slate-900/60 hover:bg-slate-800/90 active:bg-cyan-950 border border-cyan-500/40 hover:border-cyan-400 text-cyan-400 flex items-center justify-center transition-all cursor-pointer disabled:opacity-40 select-none active:scale-95',
                isBiometricVerifying
                  ? 'animate-pulse bg-cyan-950/60 border-cyan-400 text-cyan-300'
                  : 'animate-[pulse_2.5s_cubic-bezier(0.4,0,0.6,1)_infinite]'
              )}
            >
              <Fingerprint
                className={cn(
                  'w-6 h-6 drop-shadow-[0_0_6px_rgba(6,182,212,0.6)]',
                  isBiometricVerifying ? 'animate-bounce text-cyan-300' : 'text-cyan-400'
                )}
              />
            </button>
          ) : (
            <div className="h-14 sm:h-16" />
          )}

          {/* 0 Key */}
          <button
            type="button"
            id="lock-keypad-0"
            onClick={() => handleDigit('0')}
            disabled={isRateLimited || isSubmitting}
            className="h-14 sm:h-16 rounded-2xl bg-slate-900/70 hover:bg-slate-800/90 active:bg-cyan-950 border border-slate-800 hover:border-slate-700 active:border-cyan-500 text-xl font-bold font-mono text-white shadow-md flex items-center justify-center transition-all cursor-pointer disabled:opacity-40 select-none active:scale-95"
          >
            0
          </button>

          {/* Backspace Key */}
          <button
            type="button"
            id="lock-keypad-backspace"
            onClick={handleBackspace}
            disabled={isRateLimited || isSubmitting || enteredPin.length === 0}
            title="Delete digit"
            className="h-14 sm:h-16 rounded-2xl bg-slate-900/40 hover:bg-slate-800/80 active:bg-slate-800 border border-slate-800/60 hover:border-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-all cursor-pointer disabled:opacity-30 select-none active:scale-95"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Bottom Actions: Forgot PIN / Emergency Assistance */}
      <div className="relative z-10 flex flex-col items-center gap-2 pt-4">
        <button
          type="button"
          onClick={() => setIsResetDialogOpen(true)}
          className="text-xs text-slate-400 hover:text-cyan-300 font-medium transition-colors cursor-pointer flex items-center gap-1.5 py-1 px-3 rounded-lg hover:bg-slate-900/60"
        >
          <HelpCircle className="w-3.5 h-3.5" />
          <span>Forgot Passcode?</span>
        </button>

        <p className="text-[10px] text-slate-400 text-center max-w-xs">
          Passcode verification executes 100% offline within your local device enclave.
        </p>
      </div>

      {/* Emergency Reset Dialog */}
      {isResetDialogOpen && (
        <div className="fixed inset-0 z-[10000] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 text-slate-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-amber-400">
                <AlertTriangle className="w-5 h-5" />
                <h3 className="text-base font-bold font-heading text-white">
                  Reset Passcode Lock
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsResetDialogOpen(false);
                  setResetConfirmed(false);
                }}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Afinity stores a salted hash of your passcode locally on this device to lock the interface. If you forgot your passcode, you can clear the PIN lock while preserving your existing financial records.
            </p>

            <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
              <div className="flex items-center gap-2 text-cyan-300 font-semibold">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Local Device Passcode Lock</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Resetting the lock removes the PIN barrier on this device so you can re-enter your dashboard or set a new passcode in Preferences. Local browser records remain unencrypted at rest.
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setIsResetDialogOpen(false);
                  setResetConfirmed(false);
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={async () => {
                  await emergencyResetPasscode();
                  setIsResetDialogOpen(false);
                  setResetConfirmed(false);
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-500 hover:to-rose-500 text-white font-bold text-xs cursor-pointer shadow-md"
              >
                Reset PIN &amp; Unlock
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
