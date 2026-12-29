import React from 'react';
import { Modal } from '../ui/Modal';
import {
  AtelierSectionKey,
  PersonalizationAtelierHub,
} from './PersonalizationAtelierHub';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSection?: AtelierSectionKey;
  onOpenBackupModal: () => void;
  onOpenCsvModal?: () => void;
  onOpenImportModal?: () => void;
  onOpenPdfModal?: () => void;
  onOpenCategories?: () => void;
  onOpenOnboarding: () => void;
  onSuccessToast: (msg: string) => void;
}

/**
 * Reconstructed V3 Settings Modal wrapping the flagship Personalization Atelier hub.
 * Uses pure semantic theme tokens with zero hardcoded slate/cyan dark-only classes.
 */
export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  initialSection = 'appearance',
  onOpenBackupModal,
  onOpenCsvModal,
  onOpenImportModal,
  onOpenPdfModal,
  onOpenCategories,
  onOpenOnboarding,
  onSuccessToast,
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="4xl"
      title="Personalization Atelier"
      subtitle="Configure themes, navigation, layout, security, backups & application preferences"
    >
      <PersonalizationAtelierHub
        initialSection={initialSection}
        onCloseParent={onClose}
        onOpenBackupModal={onOpenBackupModal}
        onOpenCsvModal={onOpenCsvModal}
        onOpenImportModal={onOpenImportModal}
        onOpenPdfModal={onOpenPdfModal}
        onOpenCategories={onOpenCategories}
        onOpenOnboarding={onOpenOnboarding}
        onSuccessToast={onSuccessToast}
      />
    </Modal>
  );
};
