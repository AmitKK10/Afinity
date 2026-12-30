import React, { useState, useEffect } from 'react';
import {
  Shield,
  ShieldCheck,
  Lock,
  KeyRound,
  Fingerprint,
  Clock,
  CheckCircle2,
  AlertCircle,
  Delete,
  X,
  ChevronRight,
  ShieldAlert,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useSecurity } from '../../context/SecurityContext';
import { cn } from '../../utils/cn';

interface PasscodeSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode?: 'setup' | 'change' | 'disable';
  onSuccess: (message: string) => void;
}

export const PasscodeSetupModal: React.FC<PasscodeSetupModalProps> = ({
  isOpen,
  onClose,
  mode = 'setup',
  onSuccess,
}) => {
  const {
    isPasscodeConfigured,
    passcodeLength: currentPasscodeLength,
    lockOnBackground: initialLockOnBackground,
    lockTimeoutSeconds: initialTimeout,
    biometricAvailable,
    biometricEnabled: initialBiometric,
    setupPasscode,
    changePasscode,
    disablePasscode,
  } = useSecurity();

  // Mode & step state
  // Steps: 'verify_current' | 'choose_length' | 'enter_new' | 'confirm_new' | 'options'
  const [step, setStep] = useState<'verify_current' | 'enter_new' | 'confirm_new' | 'options'>(
    mode === 'setup' ? 'enter_new' : 'verify_current'
  );

  const [pinLength, setPinLength] = useState<4 | 6>(currentPasscodeLength || 4);
  const [currentPin, setCurrentPin] = useState<string>('');
  const [newPin, setNewPin] = useState<string>('');
  const [confirmPin, setConfirmPin] = useState<string>('');
  const [lockTimeout, setLockTimeout] = useState<number>(initialTimeout ?? 0);
  const [lockOnBg, setLockOnBg] = useState<boolean>(initialLockOnBackground ?? true);
  const [biometricOn, setBiometricOn] = useState<boolean>(initialBiometric ?? false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Reset state on open/mode change
  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      setPinLength(currentPasscodeLength || 4);
      setLockTimeout(initialTimeout ?? 0);
      setLockOnBg(initialLockOnBackground ?? true);
      setBiometricOn(initialBiometric ?? false);

      if (mode === 'setup') {
        setStep('enter_new');
      } else {
        setStep('verify_current');
      }
    }
  }, [isOpen, mode, currentPasscodeLength, initialTimeout, initialLockOnBackground, initialBiometric]);

  // Active PIN being edited based on current step
  const activePinValue =
    step === 'verify_current'
      ? currentPin
      : step === 'enter_new'
      ? newPin
      : step === 'confirm_new'
      ? confirmPin
      : '';

  const targetLength = step === 'verify_current' ? currentPasscodeLength : pinLength;

  const handleDigitInput = (digit: string) => {
    setErrorMsg(null);
    if (step === 'verify_current') {
      if (currentPin.length < targetLength) {
        const next = currentPin + digit;
        setCurrentPin(next);
        if (next.length === targetLength) {
          handleVerifyCurrentSubmit(next);
        }
      }
    } else if (step === 'enter_new') {
      if (newPin.length < targetLength) {
        const next = newPin + digit;
        setNewPin(next);
        if (next.length === targetLength) {
          setTimeout(() => {
            setStep('confirm_new');
          }, 150);
        }
      }
    } else if (step === 'confirm_new') {
      if (confirmPin.length < targetLength) {
        const next = confirmPin + digit;
        setConfirmPin(next);
        if (next.length === targetLength) {
          handleConfirmNewSubmit(next);
        }
      }
    }
  };

  const handleBackspace = () => {
    setErrorMsg(null);
    if (step === 'verify_current') {
      setCurrentPin((prev) => prev.slice(0, -1));
    } else if (step === 'enter_new') {
      setNewPin((prev) => prev.slice(0, -1));
    } else if (step === 'confirm_new') {
      setConfirmPin((prev) => prev.slice(0, -1));
    }
  };

  const handleVerifyCurrentSubmit = async (pinToCheck: string) => {
    if (mode === 'disable') {
      setIsSubmitting(true);
      const res = await disablePasscode(pinToCheck);
      setIsSubmitting(false);
      if (res.success) {
        onSuccess('✓ Passcode lock disabled successfully');
        onClose();
      } else {
        setErrorMsg(res.error || 'Current PIN is incorrect');
        setCurrentPin('');
      }
    } else {
      // Changing passcode
      setStep('enter_new');
    }
  };

  const handleConfirmNewSubmit = (confirmed: string) => {
    if (confirmed !== newPin) {
      setErrorMsg('PINs do not match. Please try again.');
      setConfirmPin('');
      return;
    }

    if (mode === 'change') {
      handleFinalChange(confirmed);
    } else {
      // Step to options customization
      setStep('options');
    }
  };

  const handleFinalChange = async (finalPin: string) => {
    setIsSubmitting(true);
    const res = await changePasscode(currentPin, finalPin, pinLength);
    setIsSubmitting(false);
    if (res.success) {
      onSuccess('✓ Passcode changed successfully');
      onClose();
    } else {
      setErrorMsg(res.error || 'Failed to update passcode');
      setStep('verify_current');
      setCurrentPin('');
    }
  };

  const handleFinalSetup = async () => {
    setIsSubmitting(true);
    try {
      await setupPasscode(newPin, pinLength, {
        lockOnBackground: lockOnBg,
        lockTimeoutSeconds: lockTimeout,
        biometricEnabled: biometricOn,
      });
      onSuccess(`✓ ${pinLength}-Digit PIN Lock activated`);
      onClose();
    } catch {
      setErrorMsg('Failed to enable passcode lock');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        mode === 'disable'
          ? 'Turn Off Passcode Lock'
          : mode === 'change'
          ? 'Change Vault Passcode'
          : 'Set Up Security Passcode'
      }
      subtitle={
        mode === 'disable'
          ? 'Verify your current PIN to remove lock protection'
          : 'Protect your financial vault when backgrounded or switched'
      }
    >
      <div className="space-y-5 py-2 text-[var(--color-text-primary)]">
        {step !== 'options' ? (
          <div className="flex flex-col items-center text-center space-y-4">
            {/* Header Icon */}
            <div className="p-3 rounded-2xl bg-[var(--color-accent-primary-soft)] border border-[var(--color-accent-primary)]/30 text-[var(--color-accent-primary)]">
              <KeyRound className="w-6 h-6" />
            </div>

            {/* Step Heading */}
            <div>
              <h4 className="text-base font-bold text-[var(--color-text-primary)] font-heading">
                {step === 'verify_current'
                  ? 'Enter Current Passcode'
                  : step === 'enter_new'
                  ? 'Choose New Passcode'
                  : 'Confirm New Passcode'}
              </h4>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                {step === 'verify_current'
                  ? 'Enter your existing PIN to continue'
                  : step === 'enter_new'
                  ? `Enter a ${pinLength}-digit PIN code`
                  : 'Re-enter the same PIN code to confirm'}
              </p>
            </div>

            {/* Length Switcher if entering new PIN */}
            {step === 'enter_new' && mode === 'setup' && (
              <div className="flex items-center gap-1.5 bg-[var(--color-bg-subtle)] p-1 rounded-xl border border-[var(--color-border-default)] text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setPinLength(4);
                    setNewPin('');
                  }}
                  className={cn(
                    'px-3 py-1 rounded-lg font-bold transition-all cursor-pointer',
                    pinLength === 4
                      ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] shadow-sm'
                      : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                  )}
                >
                  4 Digits
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPinLength(6);
                    setNewPin('');
                  }}
                  className={cn(
                    'px-3 py-1 rounded-lg font-bold transition-all cursor-pointer',
                    pinLength === 6
                      ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] shadow-sm'
                      : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                  )}
                >
                  6 Digits
                </button>
              </div>
            )}

            {/* PIN Bubble Displays */}
            <div className="flex items-center justify-center gap-3.5 py-2">
              {Array.from({ length: targetLength }).map((_, idx) => {
                const isFilled = idx < activePinValue.length;
                return (
                  <div
                    key={idx}
                    className={cn(
                      'w-4 h-4 rounded-full border-2 transition-all duration-150',
                      isFilled
                        ? 'bg-[var(--color-accent-primary)] border-[var(--color-accent-primary)] scale-110'
                        : 'border-[var(--color-border-strong)] bg-[var(--color-bg-subtle)]'
                    )}
                  />
                );
              })}
            </div>

            {/* Error Feedback */}
            <div className="h-5 flex items-center justify-center">
              {errorMsg ? (
                <span className="text-xs font-bold text-[var(--color-negative)] flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>{errorMsg}</span>
                </span>
              ) : null}
            </div>

            {/* Numeric Keypad */}
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3 w-full max-w-[260px] pt-1">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => handleDigitInput(d)}
                  disabled={isSubmitting}
                  className="h-12 sm:h-14 rounded-2xl bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-hover)] active:bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-default)] hover:border-[var(--color-border-strong)] text-lg font-bold font-mono text-[var(--color-text-primary)] flex items-center justify-center cursor-pointer active:scale-95 transition-all shadow-sm"
                >
                  {d}
                </button>
              ))}
              <div className="h-12 sm:h-14" />
              <button
                type="button"
                onClick={() => handleDigitInput('0')}
                disabled={isSubmitting}
                className="h-12 sm:h-14 rounded-2xl bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-hover)] active:bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-default)] hover:border-[var(--color-border-strong)] text-lg font-bold font-mono text-[var(--color-text-primary)] flex items-center justify-center cursor-pointer active:scale-95 transition-all shadow-sm"
              >
                0
              </button>
              <button
                type="button"
                onClick={handleBackspace}
                disabled={isSubmitting || activePinValue.length === 0}
                aria-label="Delete digit"
                className="h-12 sm:h-14 rounded-2xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] flex items-center justify-center cursor-pointer active:scale-95 transition-all disabled:opacity-30"
              >
                <Delete className="w-5 h-5" />
              </button>
            </div>
          </div>
        ) : (
          /* Step 3: Options & Auto-Lock Configuration */
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-[var(--color-positive-soft)] border border-[var(--color-positive-border)] flex items-center gap-3 text-[var(--color-positive)]">
              <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
              <div className="text-xs">
                <span className="font-bold text-[var(--color-text-primary)] block">PIN Configured</span>
                <span className="text-[var(--color-text-secondary)]">Your {pinLength}-digit passcode has been confirmed. Customize auto-lock triggers below.</span>
              </div>
            </div>

            {/* Auto-Lock Trigger Options */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-[var(--color-text-secondary)] uppercase tracking-wider font-heading flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
                <span>Auto-Lock on Background / App Switch</span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[
                  { seconds: 0, label: 'Immediately', desc: 'Locks as soon as you switch apps' },
                  { seconds: 30, label: 'After 30 seconds', desc: 'Allows quick multi-tasking' },
                  { seconds: 60, label: 'After 1 minute', desc: 'Locks after 1m inactivity' },
                  { seconds: 300, label: 'After 5 minutes', desc: 'Extended vault session' },
                ].map((opt) => {
                  const isSelected = lockTimeout === opt.seconds;
                  return (
                    <button
                      key={opt.seconds}
                      type="button"
                      onClick={() => setLockTimeout(opt.seconds)}
                      className={cn(
                        'p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col',
                        isSelected
                          ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-accent-primary)] text-[var(--color-text-primary)]'
                          : 'bg-[var(--color-bg-surface)] border-[var(--color-border-default)] text-[var(--color-text-secondary)] hover:border-[var(--color-border-strong)]'
                      )}
                    >
                      <span className="text-xs font-bold font-heading text-[var(--color-text-primary)]">{opt.label}</span>
                      <span className="text-[10px] text-[var(--color-text-muted)] mt-0.5">{opt.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Biometric Toggle if supported */}
            {biometricAvailable && (
              <div className="p-3.5 rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Fingerprint className="w-5 h-5 text-[var(--color-accent-primary)]" />
                  <div>
                    <span className="text-xs font-bold text-[var(--color-text-primary)] block">Biometric Fast Unlock</span>
                    <span className="text-[11px] text-[var(--color-text-muted)]">Unlock via Face ID, Touch ID, or Windows Hello</span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={biometricOn}
                  onChange={(e) => setBiometricOn(e.target.checked)}
                  className="w-4 h-4 accent-[var(--color-accent-primary)] rounded cursor-pointer"
                />
              </div>
            )}

            {/* Final Action Button */}
            <div className="pt-3 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setStep('enter_new')}
                className="py-2.5 px-4 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-default)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] font-bold text-xs cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={handleFinalSetup}
                disabled={isSubmitting}
                className="af-btn-primary flex-1 py-3 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{isSubmitting ? 'Activating Lock...' : 'Activate Passcode Protection'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
