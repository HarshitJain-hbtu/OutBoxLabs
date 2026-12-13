export function Skeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="divide-y divide-[#E6E1D8]">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-4">
          <div className="h-4 w-1/4 animate-pulse rounded bg-[#E6E1D8]/70" />
          <div className="h-4 w-2/5 animate-pulse rounded bg-[#E6E1D8]/70" />
          <div className="h-4 w-1/6 animate-pulse rounded bg-[#E6E1D8]/70" />
          <div className="ml-auto h-5 w-16 animate-pulse rounded-full bg-[#E6E1D8]/70" />
        </div>
      ))}
    </div>
  );
}
