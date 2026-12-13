interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
}

export function SearchBar({ value, onChange }: SearchBarProps) {
  return (
    <div className="relative w-full max-w-sm">
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
        stroke="#6B665E"
        strokeWidth="1.5"
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
      >
        <circle cx="7" cy="7" r="4.5" />
        <path d="M10.5 10.5L14 14" strokeLinecap="round" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search emails..."
        className="w-full rounded-[8px] border border-[#E6E1D8] bg-white py-2 pr-3 pl-9 text-sm text-[#1F1D1A] placeholder:text-[#6B665E]/70 focus:border-[#2F5D50] focus:outline-none focus:ring-1 focus:ring-[#2F5D50]"
      />
    </div>
  );
}
