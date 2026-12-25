import React, { useEffect, useState } from 'react';
import { motion, useSpring, useTransform } from 'motion/react';
import { cn } from '../../utils/cn';
import type { AnimationPreferenceId, EffectIntensityId } from '../../services/themeEngine';
import { formatRupee } from '../../utils/formatters';

/**
 * Reads active motion & effect intensity attributes straight from the DOM
 * so Effect primitives automatically respect Reduced/Disabled Motion and
 * OS `prefers-reduced-motion` without creating a second theme context.
 */
export function useMotionConfig(): {
  animations: AnimationPreferenceId;
  effectIntensity: EffectIntensityId;
  prefersReduced: boolean;
  canAnimate: boolean;
  canUseDecorativeMotion: boolean;
} {
  const read = () => {
    if (typeof document === 'undefined' || typeof window === 'undefined') {
      return {
        animations: 'standard' as AnimationPreferenceId,
        effectIntensity: 'balanced' as EffectIntensityId,
        prefersReduced: false,
      };
    }
    const root = document.documentElement;
    const anim = (root.getAttribute('data-animations') || 'standard') as AnimationPreferenceId;
    const intensity = (root.getAttribute('data-effect-intensity') || 'balanced') as EffectIntensityId;
    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return { animations: anim, effectIntensity: intensity, prefersReduced };
  };

  const [cfg, setCfg] = useState(read);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const update = () => setCfg(read());
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-animations', 'data-effect-intensity'],
    });
    const mq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    mq?.addEventListener?.('change', update);
    return () => {
      observer.disconnect();
      mq?.removeEventListener?.('change', update);
    };
  }, []);

  const canAnimate = !cfg.prefersReduced && cfg.animations !== 'disabled';
  const canUseDecorativeMotion =
    canAnimate &&
    cfg.animations === 'standard' &&
    (cfg.effectIntensity === 'premium' || cfg.effectIntensity === 'cinematic');

  return { ...cfg, canAnimate, canUseDecorativeMotion };
}

/**
 * Non-interactive atmospheric mesh + optional subtle radial orbs.
 * Strictly pointer-events-none and zero full-screen blur filters for mobile FPS.
 */
export const AmbientBackdrop: React.FC<{
  className?: string;
  showOrbs?: boolean;
}> = ({ className, showOrbs = true }) => (
  <div
    aria-hidden="true"
    className={cn('absolute inset-0 overflow-hidden pointer-events-none select-none', className)}
  >
    <div className="af-mesh-bg absolute inset-0" />
    {showOrbs && (
      <>
        <div
          className="af-ambient-orb absolute -top-24 -right-20 w-72 h-72 rounded-full"
          style={{
            background: 'radial-gradient(circle, var(--decorative-orb-1) 0%, transparent 70%)',
          }}
        />
        <div
          className="af-ambient-orb absolute -bottom-24 -left-20 w-64 h-64 rounded-full"
          style={{
            background: 'radial-gradient(circle, var(--decorative-orb-2) 0%, transparent 70%)',
          }}
        />
      </>
    )}
  </div>
);

/** Subtle gradient-edge surface frame for hero or spotlight cards. */
export const GradientBorderSurface: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className }) => (
  <div
    data-ui-v2=""
    className={cn(
      'af-gradient-border relative rounded-[var(--radius-card-lg)] bg-[var(--color-bg-card)]',
      className
    )}
  >
    {children}
  </div>
);

/** Smooth metallic light sweep active on Premium / Cinematic settings only. */
export const CardShimmer: React.FC<{ className?: string }> = ({ className }) => (
  <div
    aria-hidden="true"
    className={cn('af-card-shimmer absolute inset-0 rounded-[inherit] pointer-events-none', className)}
  />
);

/**
 * Smooth financial number transition honoring Privacy Mode, Indian/International
 * formatting, and Reduced/Disabled motion preferences.
 */
export const AnimatedNumber: React.FC<{
  value: number;
  decimals?: number;
  compact?: boolean;
  showSign?: boolean;
  className?: string;
  exact?: boolean;
}> = ({ value, decimals = 0, compact = false, showSign = false, className, exact = false }) => {
  const { canAnimate } = useMotionConfig();
  const safeValue = Number.isFinite(value) ? value : 0;
  const spring = useSpring(safeValue, {
    stiffness: 180,
    damping: 28,
    mass: 0.7,
  });
  const display = useTransform(spring, (latest) =>
    formatRupee(latest, { decimals, compact, showSign, exact })
  );
  const [text, setText] = useState(() =>
    formatRupee(safeValue, { decimals, compact, showSign, exact })
  );

  useEffect(() => {
    if (!canAnimate) {
      spring.jump(safeValue);
      setText(formatRupee(safeValue, { decimals, compact, showSign, exact }));
      return;
    }
    spring.set(safeValue);
  }, [safeValue, canAnimate, spring, decimals, compact, showSign, exact]);

  useEffect(() => {
    return display.on('change', (v) => setText(v));
  }, [display]);

  return (
    <span className={cn('tabular-nums', className)}>
      {text}
    </span>
  );
};

/** Compositor-only entrance animation (transform + opacity). */
export const AnimatedEntrance: React.FC<{
  children: React.ReactNode;
  delay?: number;
  className?: string;
}> = ({ children, delay = 0, className }) => {
  const { canAnimate, animations } = useMotionConfig();
  if (!canAnimate || animations === 'reduced') {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

/** Stagger container for coordinated card entrances. */
export const StaggerGroup: React.FC<{
  children: React.ReactNode;
  className?: string;
  staggerDelay?: number;
}> = ({ children, className, staggerDelay = 0.05 }) => {
  const { canUseDecorativeMotion } = useMotionConfig();
  if (!canUseDecorativeMotion) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: staggerDelay } },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

export const StaggerItem: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className }) => {
  const { canUseDecorativeMotion } = useMotionConfig();
  if (!canUseDecorativeMotion) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 10 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.26, ease: [0.16, 1, 0.3, 1] },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};
