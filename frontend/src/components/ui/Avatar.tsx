export function Avatar({ src, name }: { src: string | null; name: string }) {
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className="h-8 w-8 rounded-full border border-[#E6E1D8] object-cover"
      />
    );
  }
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  return (
    <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E6E1D8] bg-[#FAF8F4] text-xs font-medium text-[#1F1D1A]">
      {initial}
    </div>
  );
}
