interface JobMatchBadgeProps {
  score: number;
}

/** Match score with the same colour bands everywhere it appears. */
export function JobMatchBadge({ score }: JobMatchBadgeProps) {
  const color =
    score >= 80
      ? "border-good-line bg-good-wash text-good"
      : score >= 60
        ? "border-mint-line bg-mint-soft text-brand-deep"
        : "border-line bg-sunken text-ink-soft";

  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-1 text-xs font-bold whitespace-nowrap ${color}`}
    >
      {score}% match
    </span>
  );
}
