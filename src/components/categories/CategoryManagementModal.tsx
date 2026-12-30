import React from 'react';
import { Modal } from '../ui/Modal';
import { TransactionCategoryType } from '../../types';
import { CategoryLibraryWorkspace } from './CategoryLibraryWorkspace';

interface CategoryManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialType?: TransactionCategoryType;
  onToast?: (message: string) => void;
}

export const CategoryManagementModal: React.FC<CategoryManagementModalProps> = ({
  isOpen,
  onClose,
  initialType = 'EXPENSE',
  onToast,
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="2xl"
      title="Category Library"
      subtitle="Manage income and expense categories without altering historical records"
    >
      <CategoryLibraryWorkspace
        initialType={initialType}
        compactHeader
        onToast={onToast}
      />
    </Modal>
  );
};
