import React from 'react';
import { Modal } from '../ui/Modal';
import { DashboardComposerPanel } from '../settings/DashboardComposerPanel';

interface DashboardCustomizationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessToast?: (msg: string) => void;
}

/**
 * V3 wrapper around DashboardComposerPanel so Home screen shortcut triggers
 * and Settings Studio share the exact same accessible composer experience.
 */
export const DashboardCustomizationModal: React.FC<DashboardCustomizationModalProps> = ({
  isOpen,
  onClose,
  onSuccessToast,
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="2xl"
      title="Dashboard Composer"
      subtitle="Reorder, show, or hide sections on your Home command center"
    >
      <DashboardComposerPanel
        onSuccessToast={onSuccessToast}
        onSaved={onClose}
      />
    </Modal>
  );
};
