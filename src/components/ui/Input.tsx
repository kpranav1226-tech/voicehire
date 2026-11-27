import type { InputHTMLAttributes } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export function Input({ label, error, helperText, className = '', id, ...props }: InputProps) {
  const inputId = id || label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-ink-700">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border text-base text-ink-900 transition-colors
          ${error
            ? 'border-accent-red bg-accent-red-light/40 focus:border-accent-red'
            : 'border-surface-300 bg-white focus:border-primary-600 hover:border-surface-400'
          }
          focus:outline-none focus:ring-2 focus:ring-primary-600/15
          placeholder:text-ink-500/60 ${className}`}
        {...props}
      />
      {error && <p className="text-sm text-accent-red">{error}</p>}
      {helperText && !error && <p className="text-xs text-ink-500">{helperText}</p>}
    </div>
  );
}
