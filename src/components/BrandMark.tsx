import React from 'react';
import { Sparkles, Leaf, Coffee, Flower2 } from 'lucide-react';

export function MachaLogo({
  logoUrl,
  size = 'md',
  light = false,
}: {
  logoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
  light?: boolean;
}) {
  const dims = size === 'lg' ? 'w-14 h-14' : size === 'sm' ? 'w-8 h-8' : 'w-11 h-11';
  const textClass =
    size === 'lg' ? 'text-4xl' : size === 'sm' ? 'text-xl' : 'text-2xl';

  return (
    <div className="inline-flex items-center gap-3 select-none">
      {logoUrl ? (
        <img
          src={logoUrl}
          alt="macha.go"
          className={`${dims} rounded-2xl object-cover border border-[#2C2324]/15 shadow-sm`}
        />
      ) : (
        <div
          className={`${dims} rounded-2xl flex items-center justify-center shadow-sm border ${
            light
              ? 'bg-[#F2E4CA] text-[#21472E] border-[#F2E4CA]/30'
              : 'bg-[#21472E] text-[#F2E4CA] border-[#2C2324]/15'
          }`}
        >
          {/* Minimalist Chasen (bamboo matcha whisk) emblem */}
          <svg viewBox="0 0 32 32" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 5h8v5a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V5z" />
            <path d="M11 12c-3 3-4 8-3 13 2 2 14 2 16 0 1-5 0-10-3-13" />
            <path d="M14 12v14M18 12v14M16 12v14" strokeOpacity="0.65" />
          </svg>
        </div>
      )}
      <div className="flex flex-col text-left">
        <span
          className={`font-serif-editorial font-bold tracking-tight leading-none ${textClass} ${
            light ? 'text-[#F2E4CA]' : 'text-[#2C2324]'
          }`}
        >
          macha<span className="text-[#8EAF68]">.</span>go
        </span>
        <span
          className={`text-[10px] uppercase tracking-[0.22em] font-semibold mt-0.5 ${
            light ? 'text-[#F2E4CA]/75' : 'text-[#2C2324]/60'
          }`}
        >
          Loyalty Club
        </span>
      </div>
    </div>
  );
}

export function StampMotifIcon({
  icon,
  className = 'w-6 h-6',
}: {
  icon: string;
  className?: string;
}) {
  switch (icon) {
    case 'leaf':
      return <Leaf className={className} strokeWidth={2.2} />;
    case 'cup':
      return <Coffee className={className} strokeWidth={2.2} />;
    case 'sakura':
      return <Flower2 className={className} strokeWidth={2.2} />;
    case 'star':
      return <Sparkles className={className} strokeWidth={2.2} />;
    case 'whisk':
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.1">
          <path d="M9 3h6v4a1.5 1.5 0 0 1-1.5 1.5h-3A1.5 1.5 0 0 1 9 7V3z" />
          <path d="M8 8.5C5.5 11 5 15 6 19c2 1.5 10 1.5 12 0 1-4 .5-8-2-10.5" />
          <path d="M10.5 8.5v11M13.5 8.5v11" />
        </svg>
      );
  }
}
