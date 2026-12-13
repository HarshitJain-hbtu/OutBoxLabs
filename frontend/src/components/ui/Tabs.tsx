interface TabItem<T extends string> {
  id: T;
  label: string;
}

interface TabsProps<T extends string> {
  items: TabItem<T>[];
  active: T;
  onChange: (id: T) => void;
}

export function Tabs<T extends string>({ items, active, onChange }: TabsProps<T>) {
  return (
    <div className="flex gap-6 border-b border-[#E6E1D8]">
      {items.map((item) => {
        const isActive = item.id === active;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={`cursor-pointer border-b-2 pb-2.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#2F5D50] ${
              isActive
                ? 'border-[#2F5D50] text-[#1F1D1A]'
                : 'border-transparent text-[#6B665E] hover:text-[#1F1D1A]'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
