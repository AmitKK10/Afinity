/**
 * Centralized Official Developer Identity & Application Attribution Configuration (UI 18.1)
 *
 * Strictly public branding metadata. Never stored in IndexedDB, never included in
 * user financial backups, and never mixed with vault records.
 */

export type SocialPlatformId =
  | 'whatsapp'
  | 'linkedin'
  | 'github'
  | 'youtube'
  | 'instagram'
  | 'facebook';

export interface DeveloperSocialLink {
  id: SocialPlatformId;
  label: string;
  subtitle: string;
  url: string;
  accentHex: string;
  ariaLabel: string;
}

export interface DeveloperProfileConfig {
  name: string;
  initials: string;
  role: string;
  shortRole: string;
  attributionLabel: string;
  attributionLine: string;
  splashTagline: string;
  portraitUrl: string;
  portraitAlt: string;
  introduction: string;
  aboutDeveloper: string;
  aboutAfinity: string;
  afinityCapabilities: ReadonlyArray<{
    title: string;
    detail: string;
  }>;
  portfolioLabel: string;
  portfolioUrl: string;
  whatsappDisplay: string;
  whatsappRawDigits: string;
  whatsappUrl: string;
  socialLinks: ReadonlyArray<DeveloperSocialLink>;
}

export const DEVELOPER_PROFILE: DeveloperProfileConfig = {
  name: 'Amit Kiran Kar',
  initials: 'AK',
  role: 'Creator, Developer & Maintainer of Afinity',
  shortRole: 'Creator & Maintainer',
  attributionLabel: 'Developed & Maintained by',
  attributionLine: 'Developed & Maintained by Amit Kiran Kar',
  splashTagline: 'Crafted with purpose. Built for clarity.',
  portraitUrl: '/assets/developer/amit-kiran-kar.webp',
  portraitAlt: 'Portrait of Amit Kiran Kar, creator, developer and maintainer of Afinity',
  introduction:
    'Building Afinity to make personal finance management simpler, smarter and more transparent.',
  aboutDeveloper:
    'Amit Kiran Kar is the creator, developer and maintainer of Afinity, a personal financial management application designed to bring financial clarity, organization and control into one unified experience.',
  aboutAfinity:
    'Afinity is a local-first personal finance command center designed for clarity, structured tracking, and transparent net-worth reporting without relying on external server databases for your personal vault.',
  afinityCapabilities: [
    {
      title: 'Personal Financial Management',
      detail: 'Unified organization across bank accounts, fixed deposits, physical cash vaults, and digital wallets.',
    },
    {
      title: 'Net Worth Tracking',
      detail: 'Transparent asset minus liability calculation with historical snapshots and trend comparisons.',
    },
    {
      title: 'Cashflow & Expense Management',
      detail: 'Categorized income, expenses, budgets, refunds, transfers, and recurring commitments.',
    },
    {
      title: 'Investment Monitoring',
      detail: 'Portfolio tracking across equities, mutual funds, SIP mandates, and IPO applications.',
    },
    {
      title: 'Credit Management',
      detail: 'Card balances, billing dates, shared limit pools, utilization awareness, and repayments.',
    },
    {
      title: 'Financial Analytics',
      detail: 'Statement breakdowns, savings rates, spending trends, and data integrity reconciliation.',
    },
    {
      title: 'Local-First Data Management',
      detail: 'Records stay inside your browser IndexedDB vault with manual unencrypted JSON backup and restore tools.',
    },
  ],
  portfolioLabel: 'Explore My Portfolio',
  portfolioUrl: 'https://amitkk-portfolio.vercel.app/',
  whatsappDisplay: '+91 95635 74862',
  whatsappRawDigits: '+919563574862',
  whatsappUrl: 'https://wa.me/919563574862',
  socialLinks: [
    {
      id: 'whatsapp',
      label: 'WhatsApp',
      subtitle: 'Direct chat · +91 95635 74862',
      url: 'https://wa.me/919563574862',
      accentHex: '#25D366',
      ariaLabel: 'Open WhatsApp chat with Amit Kiran Kar at +91 95635 74862',
    },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      subtitle: 'Professional profile & updates',
      url: 'https://www.linkedin.com/in/amit-kiran-kar-975744277?utm_source=share_via&utm_content=profile&utm_medium=member_android',
      accentHex: '#0A66C2',
      ariaLabel: 'Visit Amit Kiran Kar on LinkedIn',
    },
    {
      id: 'github',
      label: 'GitHub',
      subtitle: 'Code repositories & open work',
      url: 'https://github.com/AmitKK10',
      accentHex: '#6e7681',
      ariaLabel: 'Visit Amit Kiran Kar on GitHub',
    },
    {
      id: 'youtube',
      label: 'YouTube',
      subtitle: 'Channel & video content',
      url: 'https://youtube.com/@amitkirankar1007?si=sWScWejegsz45L2z',
      accentHex: '#FF0000',
      ariaLabel: 'Visit Amit Kiran Kar on YouTube',
    },
    {
      id: 'instagram',
      label: 'Instagram',
      subtitle: '@amit_kiran_kar_10',
      url: 'https://www.instagram.com/amit_kiran_kar_10',
      accentHex: '#E4405F',
      ariaLabel: 'Visit Amit Kiran Kar on Instagram',
    },
    {
      id: 'facebook',
      label: 'Facebook',
      subtitle: 'Public profile & community',
      url: 'https://www.facebook.com/Kingsumanamitkirankar10',
      accentHex: '#1877F2',
      ariaLabel: 'Visit Amit Kiran Kar on Facebook',
    },
  ],
};
