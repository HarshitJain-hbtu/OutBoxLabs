import { TextareaHTMLAttributes } from 'react';

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export function Textarea({ label, error, id, className = '', ...props }: TextareaProps) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={id} className="text-xs font-medium text-[#6B665E]">
          {label}
        </label>
      )}
      <textarea
        id={id}
        className={`w-full rounded-[8px] border bg-white px-3 py-2 text-sm text-[#1F1D1A] placeholder:text-[#6B665E]/60 focus:border-[#2F5D50] focus:outline-none focus:ring-1 focus:ring-[#2F5D50] ${
          error ? 'border-red-400' : 'border-[#E6E1D8]'
        } ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-red-700">{error}</p>}
    </div>
  );
}
