export function ModulePage({
  title,
  description,
  phase,
  points,
}: {
  title: string;
  description: string;
  phase: string;
  points: string[];
}) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-muted">{description}</p>
      </header>
      <section className="rounded-xl border border-border bg-surface p-6">
        <p className="text-sm font-medium">Coming in {phase}</p>
        <ul className="mt-4 space-y-2 text-sm text-muted">
          {points.map((point) => (
            <li key={point} className="flex gap-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
