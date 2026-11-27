interface ProgressBarProps {
  value: number;
  max?: number;
  label?: string;
  showPercent?: boolean;
}

export function ProgressBar({ value, max = 100, label, showPercent = true }: ProgressBarProps) {
  const percent = Math.min(Math.round((value / max) * 100), 100);
  return (
    <div className="space-y-1.5">
      {(label || showPercent) && (
        <div className="flex justify-between text-xs">
          {label && <span className="text-ink-500 font-medium">{label}</span>}
          {showPercent && <span className="text-primary-700 font-semibold tabular-nums">{percent}%</span>}
        </div>
      )}
      <div className="h-2 bg-surface-200 rounded-sm overflow-hidden">
        <div
          className="h-full bg-primary-600 rounded-sm transition-all duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
