import React, { useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Gift, Sparkles, CheckCircle2 } from 'lucide-react';
import { AppSettings, CustomerProfile, LoyaltyCard } from '../types/loyalty';
import { MachaLogo, StampMotifIcon } from './BrandMark';

interface Props {
  customer: CustomerProfile;
  card: LoyaltyCard;
  settings: AppSettings;
  justStamped?: boolean;
  onRedeemClick?: () => void;
  redeeming?: boolean;
  previewMode?: boolean;
}

const MASCOT_IMAGE_URL =
  'https://rolcpipnnsgfafnlwidr.supabase.co/storage/v1/object/public/brand-assets/stamp-macha.go.png';

const SAKURA_PETALS = [
  { id: 1, x: '12%', delay: 0, rotate: 25 },
  { id: 2, x: '28%', delay: 0.12, rotate: -35 },
  { id: 3, x: '48%', delay: 0.05, rotate: 45 },
  { id: 4, x: '68%', delay: 0.18, rotate: -20 },
  { id: 5, x: '84%', delay: 0.08, rotate: 60 },
];

export function DigitalLoyaltyCard({
  customer,
  card,
  settings,
  justStamped = false,
  onRedeemClick,
  redeeming = false,
  previewMode = false,
}: Props) {
  const prefersReducedMotion = useReducedMotion();
  const [mascotFailed, setMascotFailed] = useState(false);

  const target = Math.max(1, settings.stamp_target || 10);
  const remaining = Math.max(0, target - card.current_stamps);
  const isUnlocked = card.current_stamps >= target;
  const progressPct = Math.min(100, Math.round((card.current_stamps / target) * 100));

  const stampsArray = Array.from({ length: target }, (_, idx) => idx < card.current_stamps);

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 18, scale: 0.98 }}
      animate={{
        opacity: 1,
        y: 0,
        scale: justStamped && !prefersReducedMotion ? [1, 1.018, 1] : 1,
      }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      style={{ backgroundColor: settings.card_color || '#21472E' }}
      className="relative overflow-hidden rounded-[28px] p-6 sm:p-7 text-[#F2E4CA] shadow-[0_20px_50px_-15px_rgba(44,35,36,0.35)] border border-[#F2E4CA]/15"
    >
      {/* Subtle decorative radial sheen */}
      <div
        className="pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full opacity-20"
        style={{ background: `radial-gradient(circle, ${settings.stamp_bg_color}, transparent 70%)` }}
      />

      {/* Elegant Sakura Petals Celebration when Reward Unlocked */}
      <AnimatePresence>
        {isUnlocked && !prefersReducedMotion && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {SAKURA_PETALS.map((petal) => (
              <motion.span
                key={petal.id}
                initial={{ opacity: 0, y: -12, rotate: 0 }}
                animate={{
                  opacity: [0, 0.9, 0],
                  y: [0, 140],
                  rotate: petal.rotate,
                }}
                transition={{
                  duration: 2.8,
                  delay: petal.delay,
                  repeat: 1,
                  ease: 'easeOut',
                }}
                style={{ left: petal.x }}
                className="absolute top-2 w-3 h-2 rounded-full bg-[#F9DCF2] shadow-sm"
              />
            ))}
          </div>
        )}
      </AnimatePresence>

      {/* Card Header */}
      <div className="relative flex items-start justify-between gap-4">
        <div>
          <MachaLogo logoUrl={settings.logo_url} size="sm" light />
          <p className="text-xs text-[#F2E4CA]/75 mt-1.5">{settings.card_subtitle}</p>
        </div>
        <div className="text-right">
          <span className="inline-block px-3 py-1 rounded-full text-[11px] font-mono font-semibold tracking-wider bg-[#F2E4CA]/12 text-[#F2E4CA] border border-[#F2E4CA]/20">
            {customer.membership_id}
          </span>
          <p className="text-[11px] text-[#F2E4CA]/65 mt-1">
            Lifetime: {card.lifetime_stamps} cups
          </p>
        </div>
      </div>

      {/* Member Info Row */}
      <div className="relative mt-6 pt-4 border-t border-[#F2E4CA]/15 flex items-end justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#F2E4CA]/65">Member</p>
          <h3 className="font-serif-editorial text-2xl sm:text-3xl font-semibold text-[#F2E4CA] leading-tight">
            {customer.full_name}
          </h3>
        </div>
        <div className="text-right">
          <p className="text-2xl font-serif-editorial font-bold text-[#F2E4CA]">
            {card.current_stamps}
            <span className="text-base font-normal text-[#F2E4CA]/65"> / {target}</span>
          </p>
          <p className="text-xs text-[#F2E4CA]/80">
            {isUnlocked
              ? 'Reward ready!'
              : `${remaining} more ${remaining === 1 ? 'stamp' : 'stamps'} to reward`}
          </p>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="relative mt-3 h-2.5 w-full rounded-full bg-[#2C2324]/45 overflow-hidden p-0.5">
        <motion.div
          initial={prefersReducedMotion ? false : { width: 0 }}
          animate={{ width: `${progressPct}%` }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          style={{
            backgroundColor: isUnlocked ? '#F9DCF2' : settings.stamp_bg_color || '#8EAF68',
          }}
          className="h-full rounded-full"
        />
      </div>

      {/* Tactile Paper Stamp Grid */}
      <div className="relative mt-6 rounded-2xl bg-[#F2E4CA] paper-surface p-4 sm:p-5 text-[#2C2324] shadow-inner">
        <div
          className={`grid gap-2.5 sm:gap-3 ${
            target <= 6 ? 'grid-cols-3' : target <= 8 ? 'grid-cols-4' : 'grid-cols-5'
          }`}
        >
          {stampsArray.map((filled, idx) => {
            const isRewardSlot = idx === target - 1;
            return (
              <div
                key={idx}
                className={`aspect-square rounded-2xl flex flex-col items-center justify-center relative border transition-colors overflow-hidden ${
                  filled
                    ? 'border-transparent shadow-sm'
                    : isRewardSlot
                    ? 'border-dashed border-[#21472E]/50 bg-[#F9DCF2]/55'
                    : 'border-dashed border-[#2C2324]/25 bg-[#2C2324]/[0.03]'
                }`}
                style={
                  filled
                    ? { backgroundColor: settings.stamp_bg_color || '#8EAF68' }
                    : undefined
                }
              >
                {filled ? (
                  <motion.div
                    initial={
                      prefersReducedMotion
                        ? false
                        : { scale: 1.55, opacity: 0, rotate: -14 }
                    }
                    animate={{ scale: 1, opacity: 1, rotate: -4 }}
                    transition={{
                      type: 'spring',
                      stiffness: 380,
                      damping: 22,
                      delay: previewMode ? 0 : idx * 0.03,
                    }}
                    className="w-full h-full flex items-center justify-center p-1.5"
                  >
                    {!mascotFailed ? (
                      <img
                        src={MASCOT_IMAGE_URL}
                        alt="macha.go mascot"
                        onError={() => setMascotFailed(true)}
                        className="w-full h-full object-contain drop-shadow-sm"
                      />
                    ) : (
                      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full border-2 border-[#21472E]/75 flex items-center justify-center bg-[#F2E4CA]/25">
                        <StampMotifIcon icon={settings.stamp_icon} className="w-5 h-5 text-[#21472E]" />
                      </div>
                    )}
                  </motion.div>
                ) : isRewardSlot ? (
                  <div className="flex flex-col items-center text-[#2C2324]/70">
                    <Gift className="w-4 h-4 text-[#21472E]" />
                    <span className="text-[9px] font-bold uppercase tracking-wider mt-0.5">Free</span>
                  </div>
                ) : (
                  <span className="text-xs font-medium text-[#2C2324]/35">{idx + 1}</span>
                )}
              </div>
            );
          })}
        </div>

        {/* Reward Footer Banner */}
        <div className="mt-4 pt-3.5 border-t border-[#2C2324]/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {settings.reward_image_url ? (
              <img
                src={settings.reward_image_url}
                alt={settings.reward_name}
                className="w-10 h-10 rounded-xl object-cover border border-[#2C2324]/15"
              />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-[#F9DCF2] text-[#2C2324] flex items-center justify-center shrink-0">
                <Gift className="w-5 h-5 text-[#21472E]" />
              </div>
            )}
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#21472E]">
                {settings.reward_name}
              </p>
              <p className="text-xs text-[#2C2324]/75 line-clamp-1">
                {settings.reward_description}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Reward Unlocked Celebration Banner */}
      <AnimatePresence>
        {isUnlocked && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.35 }}
            className="mt-4 rounded-2xl bg-[#F9DCF2] text-[#2C2324] p-4 border border-[#2C2324]/10 shadow-md"
          >
            <div className="flex items-start gap-3">
              <motion.div
                animate={prefersReducedMotion ? undefined : { rotate: [0, -8, 8, 0] }}
                transition={{ duration: 0.6, delay: 0.2 }}
                className="w-9 h-9 rounded-xl bg-[#21472E] text-[#F9DCF2] flex items-center justify-center shrink-0 mt-0.5"
              >
                <Sparkles className="w-5 h-5" />
              </motion.div>
              <div className="flex-1">
                <p className="font-serif-editorial text-lg font-bold leading-snug">
                  Congratulations! You've unlocked your free matcha reward.
                </p>
                <p className="text-xs text-[#2C2324]/80 mt-0.5">
                  Show your redemption code at the macha.go bar or in your WhatsApp order.
                </p>
                {onRedeemClick && (
                  <motion.button
                    whileHover={prefersReducedMotion ? undefined : { scale: 1.015 }}
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                    onClick={onRedeemClick}
                    disabled={redeeming}
                    className="mt-3 w-full py-2.5 px-4 rounded-xl bg-[#21472E] text-[#F2E4CA] font-semibold text-sm flex items-center justify-center gap-2 shadow-sm hover:bg-[#21472E]/92 disabled:opacity-60 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#8EAF68]" />
                    {redeeming ? 'Generating Code...' : 'Redeem Reward Now'}
                  </motion.button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
