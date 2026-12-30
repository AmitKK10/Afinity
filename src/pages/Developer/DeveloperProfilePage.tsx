import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Globe,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Code2,
  PlayCircle,
  Camera,
  Share2,
  Briefcase,
} from 'lucide-react';
import { DEVELOPER_PROFILE, SocialPlatformId } from '../../config/developerProfile';
import { AfinityLogo } from '../../components/brand/AfinityLogo';

const PlatformGlyph: React.FC<{ id: SocialPlatformId }> = ({ id }) => {
  switch (id) {
    case 'whatsapp':
      return <MessageCircle className="w-4 h-4" />;
    case 'linkedin':
      return <Briefcase className="w-4 h-4" />;
    case 'github':
      return <Code2 className="w-4 h-4" />;
    case 'youtube':
      return <PlayCircle className="w-4 h-4" />;
    case 'instagram':
      return <Camera className="w-4 h-4" />;
    case 'facebook':
      return <Share2 className="w-4 h-4" />;
  }
};

export const DeveloperProfilePage: React.FC<{ onToast?: (msg: string) => void }> = ({ onToast }) => {
  const navigate = useNavigate();
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [portraitFailed, setPortraitFailed] = useState(false);

  const handleCopyPhone = async () => {
    const numberText = DEVELOPER_PROFILE.whatsappDisplay;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(numberText);
      } else {
        const temp = document.createElement('textarea');
        temp.value = numberText;
        temp.setAttribute('readonly', '');
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
      }
      setCopiedPhone(true);
      onToast?.(`Copied ${numberText}`);
      setTimeout(() => setCopiedPhone(false), 2200);
    } catch {
      onToast?.('Unable to copy number on this browser');
    }
  };

  return (
    <div
      id="developer-profile-page"
      data-ui-v2=""
      className="max-w-5xl mx-auto px-3.5 sm:px-6 py-4 sm:py-6 pb-28 sm:pb-12 space-y-6 sm:space-y-8 min-w-0"
    >
      {/* Top Editorial Back Navigation */}
      <div className="flex items-center justify-between gap-3">
        <button
          id="developer-back-btn"
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 min-h-[40px] px-3 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-hover)] text-xs font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back</span>
        </button>

        <AfinityLogo size="sm" showWordmark={true} showTagline={false} />
      </div>

      {/* 1. Editorial Developer Hero */}
      <section
        aria-label="Developer Introduction"
        className="relative overflow-hidden rounded-3xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] p-5 sm:p-8 lg:p-10"
        style={{ boxShadow: 'var(--card-shadow)' }}
      >
        {/* Subtle atmospheric top hairline accent */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-px"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, var(--color-accent-primary) 50%, transparent 100%)',
            opacity: 0.45,
          }}
        />

        <div className="flex flex-col md:flex-row items-center md:items-center gap-6 md:gap-9 lg:gap-12">
          {/* Official Developer Portrait Frame — Explicit 4:5 aspect ratio prevents CLS */}
          <div className="shrink-0">
            <div
              className="relative w-[132px] sm:w-[152px] md:w-[184px] lg:w-[224px] aspect-[4/5] rounded-2xl p-1.5 border border-[var(--color-border-strong)] bg-[var(--color-bg-surface)] shadow-sm"
            >
              <div className="w-full h-full rounded-[12px] overflow-hidden bg-[var(--color-bg-subtle)] relative">
                {portraitFailed ? (
                  <div className="w-full h-full flex items-center justify-center bg-[var(--color-bg-elevated)] text-[var(--color-accent-primary)] font-heading text-3xl sm:text-4xl font-semibold">
                    {DEVELOPER_PROFILE.initials}
                  </div>
                ) : (
                  <img
                    id="developer-portrait-img"
                    src={DEVELOPER_PROFILE.portraitUrl}
                    alt={DEVELOPER_PROFILE.portraitAlt}
                    width={540}
                    height={720}
                    decoding="async"
                    loading="eager"
                    onError={() => setPortraitFailed(true)}
                    className="w-full h-full object-cover object-[45%_30%] block select-none"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Editorial Introduction Column */}
          <div className="flex-1 min-w-0 text-center md:text-left space-y-4">
            <div className="space-y-2">
              <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--color-accent-primary)]">
                <UserCheck className="w-3.5 h-3.5" />
                <span>{DEVELOPER_PROFILE.attributionLabel}</span>
              </p>

              <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-heading font-semibold tracking-[-0.02em] leading-[1.08] text-[var(--color-text-primary)]">
                {DEVELOPER_PROFILE.name}
              </h1>

              <p className="text-sm sm:text-base font-medium text-[var(--color-text-secondary)]">
                {DEVELOPER_PROFILE.role}
              </p>
            </div>

            <div className="h-px w-16 bg-[var(--color-border-strong)] mx-auto md:mx-0 opacity-60" />

            <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--color-text-secondary)] max-w-xl mx-auto md:mx-0">
              “{DEVELOPER_PROFILE.introduction}”
            </p>

            {/* Primary Portfolio Action */}
            <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center justify-center md:justify-start gap-2.5">
              <a
                id="developer-portfolio-cta"
                href={DEVELOPER_PROFILE.portfolioUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${DEVELOPER_PROFILE.portfolioLabel} (opens in a new tab)`}
                className="af-btn-primary min-h-[46px] px-5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
              >
                <Globe className="w-4 h-4 shrink-0" />
                <span>{DEVELOPER_PROFILE.portfolioLabel}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-85" />
              </a>

              <a
                id="developer-hero-whatsapp-btn"
                href={DEVELOPER_PROFILE.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Open WhatsApp conversation with Amit Kiran Kar"
                className="min-h-[46px] px-5 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-hover)] text-sm font-semibold text-[var(--color-text-primary)] inline-flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4 shrink-0 text-[var(--color-positive)]" />
                <span>Message on WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Connect With Me Directory & Direct WhatsApp Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* Social Connections Directory */}
        <section
          aria-labelledby="connect-heading"
          className="lg:col-span-8 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] overflow-hidden min-w-0"
        >
          <header className="px-5 py-4 border-b border-[var(--color-border-subtle)] flex items-baseline justify-between gap-2">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--color-text-dim)]">
                Public Directory
              </p>
              <h2
                id="connect-heading"
                className="text-lg font-heading font-semibold text-[var(--color-text-primary)] mt-0.5"
              >
                Connect With Me
              </h2>
            </div>
            <span className="text-[11px] text-[var(--color-text-muted)]">
              6 official channels
            </span>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 divide-[var(--color-border-subtle)]">
            {DEVELOPER_PROFILE.socialLinks.map((link, idx) => {
              const needsTopBorder = idx >= 2;
              const needsLeftBorder = idx % 2 === 1;
              return (
                <a
                  key={link.id}
                  id={`developer-social-${link.id}`}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={link.ariaLabel}
                  className={[
                    'group min-h-[68px] px-5 py-3.5 flex items-center gap-3.5 hover:bg-[var(--color-bg-hover)] transition-colors min-w-0',
                    needsTopBorder ? 'sm:border-t sm:border-[var(--color-border-subtle)]' : '',
                    needsLeftBorder ? 'sm:border-l sm:border-[var(--color-border-subtle)]' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <div
                    className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-transform group-hover:scale-[1.03]"
                    style={{
                      backgroundColor: `${link.accentHex}14`,
                      borderColor: `${link.accentHex}38`,
                      color: link.accentHex,
                    }}
                  >
                    <PlatformGlyph id={link.id} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[var(--color-text-primary)] leading-tight truncate">
                      {link.label}
                    </p>
                    <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5 truncate">
                      {link.subtitle}
                    </p>
                  </div>

                  <ExternalLink className="w-3.5 h-3.5 shrink-0 text-[var(--color-text-dim)] group-hover:text-[var(--color-accent-primary)] transition-colors" />
                </a>
              );
            })}
          </div>
        </section>

        {/* Direct WhatsApp Contact Card */}
        <section
          aria-labelledby="whatsapp-card-heading"
          className="lg:col-span-4 rounded-2xl border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] p-5 space-y-4 min-w-0"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl border border-[var(--color-positive-border)] bg-[var(--color-positive-soft)] text-[var(--color-positive)] flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--color-text-dim)]">
                Direct Line
              </p>
              <h2
                id="whatsapp-card-heading"
                className="text-base font-heading font-semibold text-[var(--color-text-primary)]"
              >
                WhatsApp Contact
              </h2>
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)]">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--color-text-dim)]">
              Phone Number
            </p>
            <p
              id="developer-whatsapp-number"
              className="text-base font-semibold font-heading tracking-wide text-[var(--color-text-primary)] af-tabular-num mt-0.5"
            >
              {DEVELOPER_PROFILE.whatsappDisplay}
            </p>
          </div>

          <div className="space-y-2">
            <a
              id="developer-open-whatsapp-btn"
              href={DEVELOPER_PROFILE.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[44px] px-4 rounded-xl bg-[var(--color-positive)] hover:opacity-90 text-[var(--color-text-inverse)] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-opacity"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Open WhatsApp</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            <button
              id="developer-copy-phone-btn"
              type="button"
              onClick={() => void handleCopyPhone()}
              className="w-full min-h-[44px] px-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-hover)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              {copiedPhone ? (
                <>
                  <Check className="w-4 h-4 text-[var(--color-positive)]" />
                  <span className="text-[var(--color-positive)]">Phone Number Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-[var(--color-text-muted)]" />
                  <span>Copy Phone Number</span>
                </>
              )}
            </button>
          </div>

          <p className="text-[11px] leading-relaxed text-[var(--color-text-muted)]">
            Opens only on explicit action. No financial records or vault data are ever attached to external links.
          </p>
        </section>
      </div>

      {/* 3. About the Developer & About Afinity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 items-start gap-5 sm:gap-6">
        <section
          aria-labelledby="about-developer-heading"
          className="lg:col-span-5 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] p-5 sm:p-6 space-y-3"
        >
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--color-accent-primary)]">
            Profile Note
          </p>
          <h2
            id="about-developer-heading"
            className="text-xl font-heading font-semibold text-[var(--color-text-primary)]"
          >
            About the Developer
          </h2>
          <p className="text-sm leading-relaxed text-[var(--color-text-secondary)]">
            {DEVELOPER_PROFILE.aboutDeveloper}
          </p>

          <div className="pt-3 mt-3 border-t border-[var(--color-border-subtle)] flex items-center gap-2.5 text-xs text-[var(--color-text-muted)]">
            <ShieldCheck className="w-4 h-4 text-[var(--color-positive)] shrink-0" />
            <span>Zero analytics tracking · Zero access to vault records</span>
          </div>
        </section>

        <section
          aria-labelledby="about-afinity-heading"
          className="lg:col-span-7 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] p-5 sm:p-6 space-y-4"
        >
          <div className="space-y-1.5">
            <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--color-accent-primary)]">
              <Sparkles className="w-3 h-3" />
              <span>Application Charter</span>
            </p>
            <h2
              id="about-afinity-heading"
              className="text-xl font-heading font-semibold text-[var(--color-text-primary)]"
            >
              About Afinity
            </h2>
            <p className="text-sm leading-relaxed text-[var(--color-text-secondary)]">
              {DEVELOPER_PROFILE.aboutAfinity}
            </p>
          </div>

          <ul className="divide-y divide-[var(--color-border-subtle)] border-t border-[var(--color-border-subtle)]">
            {DEVELOPER_PROFILE.afinityCapabilities.map((item) => (
              <li key={item.title} className="py-2.5 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3">
                <span className="text-xs font-semibold text-[var(--color-text-primary)] sm:w-52 shrink-0">
                  {item.title}
                </span>
                <span className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                  {item.detail}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* 4. Subtle Footer Attribution */}
      <footer className="pt-2 pb-2 border-t border-[var(--color-border-subtle)] flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
        <p className="text-xs text-[var(--color-text-muted)]">
          {DEVELOPER_PROFILE.attributionLabel}{' '}
          <span className="font-semibold text-[var(--color-text-primary)] font-heading">
            {DEVELOPER_PROFILE.name}
          </span>
        </p>
        <p className="text-[11px] text-[var(--color-text-dim)]">
          Afinity Personal Wealth Vault · Local-first architecture
        </p>
      </footer>
    </div>
  );
};

export default DeveloperProfilePage;
