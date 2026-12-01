import { Star } from "lucide-react";
import { cn } from "@/lib/cn";

export function Stars({ rating, className }: { rating: number; className?: string }) {
  return (
    <span role="img" aria-label={`${rating} out of 5 stars`} className={cn("inline-flex gap-0.5", className)}>
      {[1, 2, 3, 4, 5].map((value) => (
        <Star
          key={value}
          aria-hidden="true"
          className={cn("size-4", value <= rating ? "fill-amber-400 text-amber-400" : "fill-stone-200 text-stone-200")}
        />
      ))}
    </span>
  );
}

/** Five buttons to pick a rating, usable with a keyboard and a screen reader. */
export function StarPicker({
  value,
  onChange,
  label,
  size = "size-8",
}: {
  value: number;
  onChange: (value: number) => void;
  label: string;
  size?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1">
      {[1, 2, 3, 4, 5].map((option) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={value === option}
          aria-label={`${option} ${option === 1 ? "star" : "stars"}`}
          onClick={() => onChange(option)}
          className="rounded-md p-0.5 transition hover:scale-110 focus-visible:outline-2 focus-visible:outline-brand-600"
        >
          <Star
            aria-hidden="true"
            className={cn(size, option <= value ? "fill-amber-400 text-amber-400" : "fill-stone-200 text-stone-300")}
          />
        </button>
      ))}
    </div>
  );
}
