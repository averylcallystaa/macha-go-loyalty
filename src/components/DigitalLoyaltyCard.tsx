import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Gift, CheckCircle2, Sparkles } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { AppSettings } from '../types/loyalty';

interface DigitalLoyaltyCardProps {
  customerName: string;
  membershipId: string;
  currentStamps: number;
  lifetimeStamps: number;
  rewardsRedeemed: number;
  settings: AppSettings;
}

const MASCOT_STAMP_URL =
  'https://rolcpipnnsgfafnlwidr.supabase.co/storage/v1/object/public/brand-assets/stamp-mascot.png';

export const DigitalLoyaltyCard: React.FC<DigitalLoyaltyCardProps> = ({
  customerName,
  membershipId,
  currentStamps,
  lifetimeStamps,
  rewardsRedeemed,
  settings,
}) => {
  const [mascotError, setMascotError] = useState(false);

  const target = settings.stamp_target || 10;
  const filledCount = Math.min(currentStamps, target);
  const remaining = Math.max(0, target - filledCount);
  const isRewardUnlocked = currentStamps >= target;

  const cardBg = settings.card_surface_color || '#21472E';
  const stampInk = settings.stamp_ink_color || '#8EAF68';
  const useMascotImage = !mascotError;

  const renderFallbackIcon = () => {
    switch (settings.stamp_motif) {
      case 'leaf':
        return (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5">
            <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
            <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
          </svg>
        );
      case 'cup':
        return (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5">
            <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
            <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
          </svg>
        );
      case 'star':
        return (
          <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
            <path d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z" />
          </svg>
        );
      default:
        // Chasen Matcha Whisk fallback
        return (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="w-5 h-5">
            <path d="M9 3h6v3H9z" />
            <path d="M9 6c-2.5 2.5-3.5 6-3 10.5 0 1.4 1.1 2.5 2.5 2.5h7c1.4 0 2.5-1.1 2.5-2.5.5-4.5-.5-8-3-10.5" />
            <path d="M10.5 6v13M13.5 6v13M8 10c-.5 2.5-.5 5.5 0 9M16 10c.5 2.5.5 5.5 0 9" />
          </svg>
        );
    }
  };

  return (
    <div
      style={{ backgroundColor: cardBg }}
      className="relative overflow-hidden rounded-3xl p-6 text-[#F9F6EE] shadow-xl border border-white/10 transition-colors duration-300"
    >
      {/* Subtle decorative glow */}
      <div
        style={{ backgroundColor: stampInk }}
        className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full opacity-15 blur-2xl"
      />

      {/* Top Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <BrandMark size="md" />
          <div>
            <h3 className="font-serif text-lg font-semibold tracking-tight leading-tight">
              {settings.card_title || 'macha.go'}
            </h3>
            <p className="text-[10px] uppercase tracking-[0.18em] opacity-70">
              LOYALTY CLUB
            </p>
            <p className="text-xs opacity-80 mt-0.5">
              {settings.card_subtitle || 'Your Daily Healthy Matcha On The Go.'}
            </p>
          </div>
        </div>

        <div className="text-right shrink-0">
          <span className="inline-block rounded-full bg-white/15 px-3 py-1 font-mono text-xs font-semibold tracking-wider">
            {membershipId}
          </span>
          <p className="mt-1 text-[11px] opacity-75">
            Lifetime: {lifetimeStamps} cups
          </p>
        </div>
      </div>

      {/* Member Info & Stamp Counter */}
      <div className="mt-6 flex items-end justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] opacity-65">
            MEMBER
          </p>
          <p className="font-serif text-2xl font-medium tracking-tight">
            {customerName}
          </p>
        </div>
        <div className="text-right">
          <p className="font-serif text-2xl font-bold leading-none">
            {filledCount}{' '}
            <span className="text-sm font-normal opacity-70">/ {target}</span>
          </p>
          <p className="mt-1 text-[11px] opacity-80">
            {isRewardUnlocked
              ? 'Reward unlocked!'
              : `${remaining} more stamp${remaining === 1 ? '' : 's'} to reward`}
          </p>
        </div>
      </div>

      {/* Stamp Grid */}
      <div className="mt-5 grid grid-cols-5 gap-2.5">
        {Array.from({ length: target }).map((_, idx) => {
          const isFilled = idx < filledCount;
          const isLastSlot = idx === target - 1;

          return (
            <motion.div
              key={idx}
              initial={isFilled ? { scale: 0.85, opacity: 0.7 } : false}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 20 }}
              style={{
                backgroundColor: isFilled ? stampInk : 'rgba(255,255,255,0.07)',
                borderColor: isFilled ? stampInk : 'rgba(255,255,255,0.18)',
              }}
              className="relative aspect-square rounded-2xl border flex items-center justify-center overflow-hidden shadow-inner"
            >
              {isFilled ? (
                useMascotImage ? (
                  <img
                    src={MASCOT_STAMP_URL}
                    alt="macha.go mascot stamp"
                    onError={() => setMascotError(true)}
                    className="w-full h-full object-contain p-1.5 drop-shadow-sm"
                  />
                ) : (
                  <div className="text-[#17301F]">{renderFallbackIcon()}</div>
                )
              ) : isLastSlot ? (
                <Gift className="w-5 h-5 opacity-45" />
              ) : (
                <span className="text-xs font-semibold opacity-40">
                  {idx + 1}
                </span>
              )}
            </motion.div>
          );
        })}
      </div>

      {/* Reward Footer */}
      <div className="mt-5 rounded-2xl bg-black/20 px-4 py-3 flex items-center justify-between gap-3 border border-white/10">
        <div className="flex items-center gap-2.5 min-w-0">
          {isRewardUnlocked ? (
            <Sparkles className="w-5 h-5 text-amber-300 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 opacity-70 shrink-0" />
          )}
          <div className="truncate">
            <p className="text-xs font-bold uppercase tracking-wider truncate">
              {settings.reward_name || 'FREE 1 MATCHA LATTE'}
            </p>
            <p className="text-[11px] opacity-75 truncate">
              {settings.reward_description ||
                'Redeem your stamps for one complimentary matcha drink.'}
            </p>
          </div>
        </div>
        {rewardsRedeemed > 0 && (
          <span className="shrink-0 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-medium">
            {rewardsRedeemed}x redeemed
          </span>
        )}
      </div>
    </div>
  );
};
