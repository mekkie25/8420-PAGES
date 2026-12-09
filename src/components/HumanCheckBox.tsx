import React from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';

interface HumanCheckBoxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  id?: string;
}

export const HumanCheckBox: React.FC<HumanCheckBoxProps> = ({
  checked,
  onChange,
  id = 'not-a-robot-check',
}) => {
  return (
    <div className="inline-flex items-center justify-between gap-5 px-3.5 py-2.5 rounded-lg border border-[#D4D0C5] bg-[#FAF9F6] shadow-2xs select-none max-w-full">
      <label htmlFor={id} className="inline-flex items-center gap-3 cursor-pointer">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="w-6 h-6 rounded border-2 border-[#BDB8AA] accent-[#1B5E3F] cursor-pointer shrink-0"
        />
        <span className="text-sm font-medium text-[#181A1B]">I&apos;m not a robot</span>
      </label>

      <div className="flex flex-col items-center justify-center pl-2 border-l border-[#E5E3DC] text-[#5E6266] shrink-0">
        {checked ? (
          <ShieldCheck size={20} className="text-[#1B5E3F]" />
        ) : (
          <RefreshCw size={18} className="text-[#2563EB]" />
        )}
        <span className="text-[9px] font-medium tracking-tight mt-0.5 text-[#6B7075]">
          8420 Check
        </span>
      </div>
    </div>
  );
};
