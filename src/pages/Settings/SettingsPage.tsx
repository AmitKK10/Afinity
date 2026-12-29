import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import {
  AtelierSectionKey,
  PersonalizationAtelierHub,
} from '../../components/settings/PersonalizationAtelierHub';

interface SettingsPageProps {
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
 * Dedicated route view for /settings, /appearance, and /personalization deep links.
 * Shares the exact same PersonalizationAtelierHub as SettingsModal.
 */
export const SettingsPage: React.FC<SettingsPageProps> = ({
  initialSection = 'appearance',
  onOpenBackupModal,
  onOpenCsvModal,
  onOpenImportModal,
  onOpenPdfModal,
  onOpenCategories,
  onOpenOnboarding,
  onSuccessToast,
}) => {
  const navigate = useNavigate();

  return (
    <div id="afinity-settings-page" data-ui-v2="" className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[var(--color-border-subtle)]">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Command Center</span>
          </button>
          <h1 className="text-2xl sm:text-3xl font-semibold font-heading tracking-tight text-[var(--color-text-primary)]">
            Personalization Atelier
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-text-secondary)]">
            Tailor themes, typography, navigation, Home layout, security, and local backups.
          </p>
        </div>
      </div>

      <div className="af-card rounded-2xl p-4 sm:p-6 border border-[var(--color-border-default)]">
        <PersonalizationAtelierHub
          initialSection={initialSection}
          onCloseParent={() => navigate('/')}
          onOpenBackupModal={onOpenBackupModal}
          onOpenCsvModal={onOpenCsvModal}
          onOpenImportModal={onOpenImportModal}
          onOpenPdfModal={onOpenPdfModal}
          onOpenCategories={onOpenCategories}
          onOpenOnboarding={onOpenOnboarding}
          onSuccessToast={onSuccessToast}
        />
      </div>
    </div>
  );
};
