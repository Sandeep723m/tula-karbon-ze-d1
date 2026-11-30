import { MotionConfig, motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';

const ease = [0.2, 0.8, 0.2, 1] as const;

export function ProductMotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user" transition={{ duration: 0.18, ease }}>{children}</MotionConfig>;
}

export function AnalyticsSection({ children, className }: { children: ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  // The section is always readable. Only its position changes on first view.
  return <motion.section
    className={className}
    initial={reduced ? false : { y: 4 }}
    whileInView={{ y: 0 }}
    viewport={{ once: true, amount: 0.15 }}
    transition={{ duration: reduced ? 0 : 0.24, ease }}
  >{children}</motion.section>;
}
