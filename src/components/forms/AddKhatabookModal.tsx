import React from 'react';
import { AddKhatabookEntryModal } from '../khatabook/AddKhatabookEntryModal';

interface AddKhatabookModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (msg: string) => void;
}

/**
 * Delegates directly to the reconstructed UI 11 AddKhatabookEntryModal so all entry points
 * share identical V3 styling, local-calendar dates, submit guards, and accounting honesty.
 */
export const AddKhatabookModal: React.FC<AddKhatabookModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  return (
    <AddKhatabookEntryModal
      isOpen={isOpen}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
};
