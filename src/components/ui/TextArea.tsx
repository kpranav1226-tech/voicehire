import type { TextareaHTMLAttributes } from 'react';

interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export function TextArea({ label, error, className = '', id, ...props }: TextAreaProps) {
  const areaId = id || label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={areaId} className="block text-sm font-medium text-ink-700">
          {label}
        </label>
      )}
      <textarea
        id={areaId}
        className={`w-full px-3.5 py-2.5 rounded-lg border text-base text-ink-900 transition-colors resize-y min-h-[104px]
          ${error
            ? 'border-accent-red bg-accent-red-light/40'
            : 'border-surface-300 bg-white focus:border-primary-600 hover:border-surface-400'
          }
          focus:outline-none focus:ring-2 focus:ring-primary-600/15
          placeholder:text-ink-500/60 ${className}`}
        {...props}
      />
      {error && <p className="text-sm text-accent-red">{error}</p>}
    </div>
  );
}
