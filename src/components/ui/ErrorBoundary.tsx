import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home, RotateCw } from 'lucide-react';
import { isDynamicImportError } from '../../utils/lazyWithRetry';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
  fallbackMessage?: string;
  onReset?: () => void;
  showHomeButton?: boolean;
  compact?: boolean;
  modalOverlay?: boolean;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false, error: null };

  constructor(props: ErrorBoundaryProps) {
    super(props);
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[Afinity ErrorBoundary] Uncaught render error:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    this.props.onReset?.();
  };

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    this.setState({ hasError: false, error: null });
    if (window.location.hash) {
      window.location.hash = '#/';
    } else {
      window.location.pathname = '/';
    }
  };

  render() {
    if (this.state.hasError) {
      const isChunkError = isDynamicImportError(this.state.error);
      const title =
        this.props.fallbackTitle ||
        (isChunkError ? 'Module failed to load' : 'Something went wrong');
      const message =
        this.props.fallbackMessage ||
        (isChunkError
          ? 'The latest app files could not be fetched. Reload the page to refresh your connection. Your financial records remain safely stored.'
          : 'An unexpected error occurred while rendering this section. Your financial records and balances remain safely stored.');

      if (this.props.compact) {
        return (
          <div
            role="alert"
            className="w-full p-4 rounded-2xl bg-[var(--color-bg-elevated)] border border-[var(--color-warning-border)] text-center space-y-2.5"
          >
            <div className="flex items-center justify-center gap-2 text-[var(--color-warning)]">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span className="text-xs font-bold font-heading">{title}</span>
            </div>
            <p className="text-[11px] text-[var(--color-text-secondary)] max-w-sm mx-auto leading-relaxed">
              {message}
            </p>
            <div className="flex items-center justify-center gap-2">
              {isChunkError ? (
                <button
                  type="button"
                  onClick={this.handleReload}
                  className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] font-bold text-[11px] cursor-pointer transition-opacity hover:opacity-90"
                >
                  <RotateCw className="w-3 h-3" />
                  <span>Reload</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={this.handleReset}
                  className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[var(--color-text-primary)] font-bold text-[11px] cursor-pointer transition-colors hover:border-[var(--color-border-strong)]"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          </div>
        );
      }

      const card = (
        <div
          role="alert"
          className="w-full max-w-md mx-auto p-6 my-4 rounded-3xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-default)] shadow-xl text-center space-y-4 animate-in fade-in duration-200"
        >
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[var(--color-warning-soft)] border border-[var(--color-warning-border)] flex items-center justify-center text-[var(--color-warning)]">
            <AlertTriangle className="w-6 h-6" />
          </div>

          <div className="space-y-1.5">
            <h3 className="text-base font-bold text-[var(--color-text-primary)] font-heading">
              {title}
            </h3>
            <p className="text-xs text-[var(--color-text-secondary)] max-w-md mx-auto leading-relaxed">
              {message}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            {isChunkError && (
              <button
                type="button"
                onClick={this.handleReload}
                className="py-2 px-4 min-h-[40px] rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-opacity hover:opacity-90 active:scale-95"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Reload App</span>
              </button>
            )}

            <button
              type="button"
              onClick={this.handleReset}
              className="py-2 px-4 min-h-[40px] rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)] text-[var(--color-text-primary)] font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{this.props.modalOverlay ? 'Close' : 'Retry'}</span>
            </button>

            {this.props.showHomeButton !== false && (
              <button
                type="button"
                onClick={this.handleGoHome}
                className="py-2 px-4 min-h-[40px] rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)] text-[var(--color-info)] font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
              >
                <Home className="w-3.5 h-3.5" />
                <span>Go Home</span>
              </button>
            )}
          </div>
        </div>
      );

      if (this.props.modalOverlay) {
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            {card}
          </div>
        );
      }

      return card;
    }

    return this.props.children;
  }
}
