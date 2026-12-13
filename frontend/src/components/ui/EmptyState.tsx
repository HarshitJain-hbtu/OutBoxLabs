export function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <svg
        width="44"
        height="44"
        viewBox="0 0 44 44"
        fill="none"
        stroke="#6B665E"
        strokeWidth="1.5"
        className="mb-3 opacity-70"
      >
        <rect x="6" y="10" width="32" height="24" rx="3" />
        <path d="M6 13l16 11 16-11" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <p className="max-w-xs text-sm text-[#6B665E]">{message}</p>
    </div>
  );
}
