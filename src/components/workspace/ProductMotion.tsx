import { MotionConfig } from 'motion/react';
import type { ReactNode } from 'react';

const ease = [0.2, 0.8, 0.2, 1] as const;

export function ProductMotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user" transition={{ duration: 0.18, ease }}>{children}</MotionConfig>;
}
