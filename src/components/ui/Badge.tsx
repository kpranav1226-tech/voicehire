import type { ReactNode } from 'react';

interface BadgeProps {
  children: ReactNode;
  variant?: 'default' | 'success' | 'warning' | 'error' | 'info';
  size?: 'sm' | 'md';
}

const variants = {
  default: 'bg-surface-200 text-ink-700 border border-surface-300',
  success: 'bg-primary-50 text-primary-700 border border-primary-200',
  warning: 'bg-accent-amber-light text-amber-900 border border-amber-200',
  error: 'bg-accent-red-light text-red-800 border border-red-200',
  info: 'bg-accent-blue-light text-blue-800 border border-blue-200',
};

export function Badge({ children, variant = 'default', size = 'sm' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 font-medium rounded-md leading-none
        ${variants[variant]}
        ${size === 'sm' ? 'px-2 py-1 text-xs' : 'px-2.5 py-1.5 text-sm'}`}
    >
      {children}
    </span>
  );
}
