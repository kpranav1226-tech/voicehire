import { Star } from 'lucide-react';

interface StarRatingProps {
  rating: number;
  maxRating?: number;
  size?: number;
  interactive?: boolean;
  onChange?: (rating: number) => void;
}

export function StarRating({ rating, maxRating = 5, size = 16, interactive = false, onChange }: StarRatingProps) {
  return (
    <div className="inline-flex items-center gap-1" role={interactive ? 'radiogroup' : undefined}>
      {Array.from({ length: maxRating }, (_, i) => {
        const filled = i < Math.floor(rating);
        const half = !filled && i < rating;
        return (
          <button
            key={i}
            type="button"
            disabled={!interactive}
            aria-label={interactive ? `Rate ${i + 1} out of ${maxRating}` : undefined}
            onClick={() => interactive && onChange?.(i + 1)}
            className={`${interactive ? 'min-h-[36px] min-w-[36px] flex items-center justify-center cursor-pointer hover:scale-105' : 'cursor-default'} transition-transform`}
          >
            <Star
              size={size}
              className={filled ? 'fill-amber-600 text-amber-600' : half ? 'fill-amber-200 text-amber-600' : 'text-surface-400'}
            />
          </button>
        );
      })}
    </div>
  );
}
