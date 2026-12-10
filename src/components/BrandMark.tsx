import React, { useState } from 'react';

const LOGO_URL =
  'https://rolcpipnnsgfafnlwidr.supabase.co/storage/v1/object/public/brand-assets/logo.png?v=2';

const MASCOT_STAMP_URL =
  'https://rolcpipnnsgfafnlwidr.supabase.co/storage/v1/object/public/brand-assets/stamp-mascot.png?v=2';

export const MachaLogo: React.FC<{
  size?: number | string;
  className?: string;
  [key: string]: any;
}> = ({ className = '' }) => {
  const [err, setErr] = useState(false);

  if (!err) {
    return (
      <div
        className={`h-10 px-3 py-1.5 rounded-xl bg-[#F9F6EE] shadow-sm flex items-center justify-center shrink-0 ${className}`}
      >
        <img
          src={LOGO_URL}
          alt="macha.go"
          onError={() => setErr(true)}
          className="h-full w-auto max-w-[130px] object-contain"
        />
      </div>
    );
  }

  return (
    <div className="h-10 px-3 rounded-xl bg-[#F9F6EE] text-[#21472E] font-serif font-bold text-base flex items-center justify-center shrink-0">
      macha.go
    </div>
  );
};

export const StampMotifIcon: React.FC<{
  icon?: string;
  motif?: string;
  size?: number | string;
  className?: string;
  [key: string]: any;
}> = ({ className = '' }) => {
  const [err, setErr] = useState(false);

  if (!err) {
    return (
      <img
        src={MASCOT_STAMP_URL}
        alt="macha.go stamp"
        onError={() => setErr(true)}
        className={`w-8 h-8 object-contain drop-shadow-sm ${className}`}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className={`w-6 h-6 ${className}`}
    >
      <path d="M9 3h6v3H9z" />
      <path d="M9 6c-2.5 2.5-3.5 6-3 10.5 0 1.4 1.1 2.5 2.5 2.5h7c1.4 0 2.5-1.1 2.5-2.5.5-4.5-.5-8-3-10.5" />
      <path d="M10.5 6v13M13.5 6v13" />
    </svg>
  );
};

export const BrandMark = MachaLogo;
