import React from 'react';
import {
  Utensils,
  Coffee,
  Car,
  Fuel,
  ShoppingBag,
  Shirt,
  Laptop,
  Smartphone,
  Home,
  Zap,
  Receipt,
  Heart,
  Stethoscope,
  GraduationCap,
  Plane,
  Dumbbell,
  Film,
  Music,
  Gift,
  Briefcase,
  TrendingUp,
  Sparkles,
  Wallet,
  Coins,
  Tag,
  Shield,
  Building,
  CreditCard,
  Percent,
  Compass,
  Award,
  BookOpen,
  DollarSign,
  type LucideIcon,
} from 'lucide-react';

export interface IconOption {
  key: string;
  label: string;
  icon: LucideIcon;
}

export const CATEGORY_ICONS: IconOption[] = [
  { key: 'Utensils', label: 'Dining', icon: Utensils },
  { key: 'Coffee', label: 'Coffee / Snacks', icon: Coffee },
  { key: 'Car', label: 'Transport', icon: Car },
  { key: 'Fuel', label: 'Fuel / Gas', icon: Fuel },
  { key: 'ShoppingBag', label: 'Shopping', icon: ShoppingBag },
  { key: 'Shirt', label: 'Clothing', icon: Shirt },
  { key: 'Laptop', label: 'Tech / Work', icon: Laptop },
  { key: 'Smartphone', label: 'Mobile / Gadget', icon: Smartphone },
  { key: 'Home', label: 'Housing / Rent', icon: Home },
  { key: 'Zap', label: 'Electricity / Power', icon: Zap },
  { key: 'Receipt', label: 'Bills / Utilities', icon: Receipt },
  { key: 'Heart', label: 'Health / Wellness', icon: Heart },
  { key: 'Stethoscope', label: 'Medical', icon: Stethoscope },
  { key: 'GraduationCap', label: 'Education', icon: GraduationCap },
  { key: 'BookOpen', label: 'Books / Learning', icon: BookOpen },
  { key: 'Plane', label: 'Travel / Flights', icon: Plane },
  { key: 'Dumbbell', label: 'Fitness / Gym', icon: Dumbbell },
  { key: 'Film', label: 'Movies / OTT', icon: Film },
  { key: 'Music', label: 'Music / Events', icon: Music },
  { key: 'Gift', label: 'Gifts / Celebrations', icon: Gift },
  { key: 'Briefcase', label: 'Salary / Career', icon: Briefcase },
  { key: 'TrendingUp', label: 'Investments / Growth', icon: TrendingUp },
  { key: 'Sparkles', label: 'Rewards / Cashback', icon: Sparkles },
  { key: 'Wallet', label: 'Wallet / Savings', icon: Wallet },
  { key: 'Coins', label: 'Dividends / Interest', icon: Coins },
  { key: 'DollarSign', label: 'Bonus / Revenue', icon: DollarSign },
  { key: 'CreditCard', label: 'Credit / Pay', icon: CreditCard },
  { key: 'Percent', label: 'Cashback / Rebate', icon: Percent },
  { key: 'Shield', label: 'Insurance / Safety', icon: Shield },
  { key: 'Building', label: 'Real Estate / Bank', icon: Building },
  { key: 'Compass', label: 'Consulting / Freelance', icon: Compass },
  { key: 'Award', label: 'Prizes / Perks', icon: Award },
  { key: 'Tag', label: 'General / Misc', icon: Tag },
];

export interface ColorOption {
  hex: string;
  name: string;
  colorTheme: string;
  bgClass: string;
  borderClass: string;
  textClass: string;
}

export const CATEGORY_COLORS: ColorOption[] = [
  {
    hex: '#c8a261',
    name: 'Champagne',
    colorTheme: 'from-amber-600 to-amber-700',
    bgClass: 'bg-[var(--color-accent-primary-soft)]',
    borderClass: 'border-[var(--color-border-highlight)]',
    textClass: 'text-[var(--color-accent-primary-hover)]',
  },
  {
    hex: '#f97316',
    name: 'Terracotta',
    colorTheme: 'from-orange-500 to-amber-600',
    bgClass: 'bg-orange-500/12',
    borderClass: 'border-orange-500/35',
    textClass: 'text-orange-600 dark:text-orange-400',
  },
  {
    hex: '#10b981',
    name: 'Emerald',
    colorTheme: 'from-emerald-500 to-teal-600',
    bgClass: 'bg-emerald-500/12',
    borderClass: 'border-emerald-500/35',
    textClass: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    hex: '#14b8a6',
    name: 'Jade',
    colorTheme: 'from-teal-500 to-emerald-600',
    bgClass: 'bg-teal-500/12',
    borderClass: 'border-teal-500/35',
    textClass: 'text-teal-600 dark:text-teal-400',
  },
  {
    hex: '#3b82f6',
    name: 'Sapphire',
    colorTheme: 'from-blue-500 to-indigo-600',
    bgClass: 'bg-blue-500/12',
    borderClass: 'border-blue-500/35',
    textClass: 'text-blue-600 dark:text-blue-400',
  },
  {
    hex: '#a855f7',
    name: 'Amethyst',
    colorTheme: 'from-purple-500 to-indigo-600',
    bgClass: 'bg-purple-500/12',
    borderClass: 'border-purple-500/35',
    textClass: 'text-purple-600 dark:text-purple-400',
  },
  {
    hex: '#ec4899',
    name: 'Rose',
    colorTheme: 'from-pink-500 to-rose-600',
    bgClass: 'bg-pink-500/12',
    borderClass: 'border-pink-500/35',
    textClass: 'text-pink-600 dark:text-pink-400',
  },
  {
    hex: '#eab308',
    name: 'Ochre',
    colorTheme: 'from-amber-500 to-yellow-600',
    bgClass: 'bg-amber-500/12',
    borderClass: 'border-amber-500/35',
    textClass: 'text-amber-600 dark:text-amber-400',
  },
  {
    hex: '#ef4444',
    name: 'Garnet',
    colorTheme: 'from-red-500 to-rose-600',
    bgClass: 'bg-red-500/12',
    borderClass: 'border-red-500/35',
    textClass: 'text-red-600 dark:text-red-400',
  },
  {
    hex: '#64748b',
    name: 'Graphite',
    colorTheme: 'from-neutral-500 to-neutral-700',
    bgClass: 'bg-[var(--color-bg-subtle)]',
    borderClass: 'border-[var(--color-border-strong)]',
    textClass: 'text-[var(--color-text-secondary)]',
  },
];

export const getCategoryIconComponent = (iconKey?: string): LucideIcon => {
  if (!iconKey) return Tag;
  const match = CATEGORY_ICONS.find((item) => item.key.toLowerCase() === iconKey.toLowerCase());
  return match ? match.icon : Tag;
};

export const getColorOption = (hex?: string): ColorOption => {
  if (!hex) return CATEGORY_COLORS[0];
  const match = CATEGORY_COLORS.find((item) => item.hex.toLowerCase() === hex.toLowerCase());
  return (
    match || {
      hex,
      name: 'Custom',
      colorTheme: 'from-neutral-600 to-neutral-800',
      bgClass: 'bg-[var(--color-bg-subtle)]',
      borderClass: 'border-[var(--color-border-default)]',
      textClass: 'text-[var(--color-text-secondary)]',
    }
  );
};
