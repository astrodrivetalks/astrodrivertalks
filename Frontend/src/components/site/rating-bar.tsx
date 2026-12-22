export function RatingBar({ label, value }: { label: string; value?: number }) {
  const v = Math.max(0, Math.min(5, value ?? 0));
  return (
    <div>
      <div className="flex justify-between text-xs"><span className="text-ink-600">{label}</span><span className="font-ui font-semibold text-ink-900 tabular">{v}/5</span></div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-fundo" role="meter" aria-valuemin={0} aria-valuemax={5} aria-valuenow={v} aria-label={label}>
        <div className="h-full rounded-full bg-primary-500" style={{ width: `${(v / 5) * 100}%` }} />
      </div>
    </div>
  );
}
