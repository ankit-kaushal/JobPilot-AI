function Block({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-lg bg-border/80 ${className}`} />;
}

export function DashboardSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <div className="space-y-3">
        <Block className="h-4 w-32" />
        <Block className="h-8 w-56" />
        <Block className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => (
          <Block key={index} className="h-28" />
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Block key={index} className="h-16" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Block className="h-80" />
        <Block className="h-80" />
      </div>
    </div>
  );
}
