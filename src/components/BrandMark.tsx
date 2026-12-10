import React, { useState } from 'react';

const LOGO_URL =
  'https://rolcpipnnsgfafnlwidr.supabase.co/storage/v1/object/public/brand-assets/logo.png';

const MASCOT_STAMP_URL =
  'https://rolcpipnnsgfafnlwidr.supabase.co/storage/v1/object/public/brand-assets/stamp-mascot.png';

export const MachaLogo: React.FC<{
  size?: number | string;
  className?: string;
  [key: string]: any;
}> = ({ size = 36, className = '' }) => {
  const [err, setErr] = useState(false);
  const px = typeof size === 'number' ? size : 36;

  if (!err) {
    return (
      <div
        style={{ width: px, height: px }}
        className={`rounded-full overflow-hidden flex items-center justify-center bg-white/10 shrink-0 ${className}`}
      >
        <img
          src={LOGO_URL}
          alt="macha.go logo"
          onError={() => setErr(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      style={{ width: px, height: px }}
      className={`rounded-full bg-white/15 border border-white/25 flex items-center justify-center shrink-0 ${className}`}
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

export const StampMotifIcon: React.FC<{
  icon?: string;
  motif?: string;
  size?: number | string;
  className?: string;
  [key: string]: any;
}> = ({ size = 24, className = '' }) => {
  const [err, setErr] = useState(false);
  const px = typeof size === 'number' ? size : 24;

  if (!err) {
    return (
      <img
        src={MASCOT_STAMP_URL}
        alt="macha.go mascot stamp"
        onError={() => setErr(true)}
        style={{ width: px, height: px }}
        className={`object-contain ${className}`}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      style={{ width: px, height: px }}
      className={className}
    >
      <path d="M9 3h6v3H9z" />
      <path d="M9 6c-2.5 2.5-3.5 6-3 10.5 0 1.4 1.1 2.5 2.5 2.5h7c1.4 0 2.5-1.1 2.5-2.5.5-4.5-.5-8-3-10.5" />
      <path d="M10.5 6v13M13.5 6v13M8 10c-.5 2.5-.5 5.5 0 9M16 10c.5 2.5.5 5.5 0 9" />
    </svg>
  );
};

export const BrandMark = MachaLogo;
