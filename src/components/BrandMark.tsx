import React, { useState } from 'react';

interface BrandMarkProps {
  logoUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SUPABASE_LOGO_URL =
  'https://rolcpipnnsgfafnlwidr.supabase.co/storage/v1/object/public/brand-assets/logo.png';

export const BrandMark: React.FC<BrandMarkProps> = ({
  logoUrl,
  size = 'md',
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);
  const finalUrl = logoUrl || SUPABASE_LOGO_URL;

  const dimensions =
    size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-14 h-14' : 'w-10 h-10';

  if (finalUrl && !imgError) {
    return (
      <div
        className={`${dimensions} rounded-full overflow-hidden flex items-center justify-center bg-white/10 shrink-0 ${className}`}
      >
        <img
          src={finalUrl}
          alt="macha.go logo"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${dimensions} rounded-full bg-white/15 border border-white/25 flex items-center justify-center shrink-0 ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="w-3/5 h-3/5 text-current"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M9 3h6" />
        <path d="M10 3v3l-2.5 3.5A4 4 0 0 0 7 11.8V18a3 3 0 0 0 3 3h4a3 3 0 0 0 3-3v-6.2a4 4 0 0 0-.5-2.3L14 6V3" />
        <path d="M7.5 13h9" />
      </svg>
    </div>
  );
};
