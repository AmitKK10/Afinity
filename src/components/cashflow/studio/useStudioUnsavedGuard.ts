import { useCallback, useEffect, useState } from 'react';
import { setUnsavedFormState } from '../../../utils/appSafety';

interface UseStudioUnsavedGuardOptions {
  formId: string;
  isOpen: boolean;
  isDirty: boolean;
  isBusy?: boolean;
  onConfirmClose: () => void;
}

/**
 * Connects Transaction Studio forms to Afinity's unsaved-form registry (protecting against
 * SW reloads) and provides a non-blocking V3 discard-confirmation flow instead of native dialogs.
 */
export function useStudioUnsavedGuard({
  formId,
  isOpen,
  isDirty,
  isBusy = false,
  onConfirmClose,
}: UseStudioUnsavedGuardOptions) {
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  useEffect(() => {
    setUnsavedFormState(formId, Boolean(isOpen && isDirty));
    return () => {
      setUnsavedFormState(formId, false);
    };
  }, [formId, isOpen, isDirty]);

  useEffect(() => {
    if (!isOpen) {
      setShowDiscardConfirm(false);
    }
  }, [isOpen]);

  const requestClose = useCallback(() => {
    if (isBusy) return;
    if (isDirty) {
      setShowDiscardConfirm(true);
      return;
    }
    onConfirmClose();
  }, [isBusy, isDirty, onConfirmClose]);

  const confirmDiscard = useCallback(() => {
    setShowDiscardConfirm(false);
    onConfirmClose();
  }, [onConfirmClose]);

  const cancelDiscard = useCallback(() => {
    setShowDiscardConfirm(false);
  }, []);

  return {
    showDiscardConfirm,
    requestClose,
    confirmDiscard,
    cancelDiscard,
  };
}
