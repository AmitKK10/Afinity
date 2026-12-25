import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { cn } from '../../utils/cn';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: string;
  size?: string;
  id?: string;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  description,
  children,
  maxWidth = 'max-w-md',
  size,
  id,
}) => {
  const displaySubtitle = subtitle || description;
  const sizeMap: Record<string, string> = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '3xl': 'max-w-3xl',
    '4xl': 'max-w-4xl',
  };
  const effectiveMaxWidth = (size && sizeMap[size]) ? sizeMap[size] : maxWidth;
  // Lock body scroll and listen for Escape key
  useEffect(() => {
    if (!isOpen) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      id={id || 'afinity-modal'}
      role="dialog"
      aria-modal="true"
      aria-label={typeof title === 'string' ? title : 'Modal Dialog'}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <div
        className={cn(
          'relative z-10 w-full max-h-[92vh] flex flex-col rounded-3xl bg-[#0f182d] border border-slate-700/80 shadow-2xl p-4 sm:p-6 overflow-hidden animate-in zoom-in-95 duration-200',
          effectiveMaxWidth
        )}
      >
        <div className="flex-shrink-0 flex items-center justify-between pb-3 mb-3 border-b border-slate-800">
          <div>
            {title && (
              <h3 className="text-lg font-bold text-white font-heading">
                {title}
              </h3>
            )}
            {displaySubtitle && (
              <p className="text-xs text-slate-400 mt-0.5">{displaySubtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-2 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer flex-shrink-0 ml-2"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overflow-x-hidden pr-1 pb-2 scrollbar-thin scrollbar-thumb-slate-700 w-full max-w-full">
          {children}
        </div>
      </div>
    </div>
  );
};
