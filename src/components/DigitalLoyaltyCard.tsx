import React, { useState } from 'react';
import {
  motion,
  AnimatePresence,
  useReducedMotion,
  useMotionValue,
  useSpring,
  useTransform,
} from 'framer-motion';
import { Gift, Sparkles, CheckCircle2, RotateCw } from 'lucide-react';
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
  { id: 1, x: '10%', delay: 0, rotate: 25 },
  { id: 2, x: '24%', delay: 0.1, rotate: -35 },
  { id: 3, x: '42%', delay: 0.04, rotate: 45 },
  { id: 4, x: '62%', delay: 0.16, rotate: -20 },
  { id: 5, x: '78%', delay: 0.07, rotate: 60 },
  { id: 6, x: '90%', delay: 0.14, rotate: -45 },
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
  const [isFlipped, setIsFlipped] = useState(true);

  // Interactive 3D Tilt & Foil Sheen values
  const mouseX = useMotionValue(0.5);
  const mouseY = useMotionValue(0.5);
  const springConfig = { stiffness: 260, damping: 24 };
  const tiltX = useSpring(useTransform(mouseY, [0, 1], [7, -7]), springConfig);
  const tiltY = useSpring(useTransform(mouseX, [0, 1], [-8, 8]), springConfig);
  const sheenX = useSpring(useTransform(mouseX, [0, 1], ['0%', '100%']), springConfig);
  const sheenY = useSpring(useTransform(mouseY, [0, 1], ['0%', '100%']), springConfig);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    mouseX.set(Math.max(0, Math.min(1, x)));
    mouseY.set(Math.max(0, Math.min(1, y)));
  };

  const handlePointerLeave = () => {
    mouseX.set(0.5);
    mouseY.set(0.5);
  };

  const target = Math.max(1, settings.stamp_target || 10);
  const remaining = Math.max(0, target - card.current_stamps);
  const isUnlocked = card.current_stamps >= target;
  const progressPct = Math.min(100, Math.round((card.current_stamps / target) * 100));

  const stampsArray = Array.from({ length: target }, (_, idx) => idx < card.current_stamps);
  const darkSurface = settings.card_color || '#21472E';
  const accentGreen = settings.stamp_bg_color || '#8EAF68';

  return (
    <div className="w-full select-none">
      {/* Header Flip Toggle */}
      <div className="flex items-center justify-between mb-2.5 px-1">
        <span className="text-[11px] font-medium uppercase tracking-[0.16em] opacity-65">
          {isFlipped ? 'Back • Stamp Card' : 'Front • Member Pass'}
        </span>
        <button
          type="button"
          onClick={() => setIsFlipped((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#21472E]/10 hover:bg-[#21472E]/20 text-[#21472E] transition-colors cursor-pointer"
        >
          <RotateCw className="w-3.5 h-3.5" />
          {isFlipped ? 'Lihat Depan Kartu' : 'Lihat Stempel'}
        </button>
      </div>

      {/* 3D Interactive Stage */}
      <div
        onClick={() => setIsFlipped((prev) => !prev)}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{ perspective: 1400 }}
        className="w-full cursor-pointer"
      >
        <motion.div
          style={{
            rotateX: prefersReducedMotion ? 0 : tiltX,
            rotateY: prefersReducedMotion ? 0 : tiltY,
            transformStyle: 'preserve-3d',
          }}
        >
          <motion.div
            animate={{
              rotateY: isFlipped ? 180 : 0,
              scale: justStamped && !prefersReducedMotion ? [1, 1.028, 0.99, 1] : 1,
            }}
            transition={{
              rotateY: { type: 'spring', stiffness: 210, damping: 23 },
              scale: { duration: 0.55 },
            }}
            style={{ transformStyle: 'preserve-3d' }}
            className="relative w-full"
          >
            {/* ==================== FRONT COVER ==================== */}
            <div
              style={{
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
              }}
              className={`${
                isFlipped ? 'pointer-events-none absolute inset-0' : 'relative'
              } overflow-hidden rounded-[28px] bg-[#F7F3EA] text-[#2C2324] shadow-[0_22px_50px_-15px_rgba(33,71,46,0.34)] border border-[#21472E]/15 flex flex-col justify-between min-h-[340px]`}
            >
              {/* Interactive Holographic Sheen */}
              {!prefersReducedMotion && (
                <motion.div
                  style={{
                    background: useTransform(
                      [sheenX, sheenY],
                      ([x, y]) =>
                        `radial-gradient(circle at ${x} ${y}, rgba(255,255,255,0.45), transparent 60%)`
                    ),
                  }}
                  className="pointer-events-none absolute inset-0 z-10"
                />
              )}

              <div className="p-6 sm:p-7 relative flex-1 flex flex-col justify-between">
                <div className="flex items-start justify-between gap-3">
                  <MachaLogo logoUrl={settings.logo_url} size="sm" />
                  <span className="px-3 py-1 rounded-full text-[11px] font-mono font-semibold tracking-wider bg-[#21472E]/10 text-[#21472E]">
                    {customer.membership_id}
                  </span>
                </div>

                <div className="my-5 flex items-center justify-between gap-4">
                  <div className="max-w-[58%]">
                    <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#21472E]/70">
                      LOYALTY CLUB PASS
                    </p>
                    <h2 className="font-serif-editorial text-3xl sm:text-4xl font-semibold text-[#21472E] leading-[1.08] mt-1">
                      {settings.card_title || 'macha.go'}
                    </h2>
                    <p className="text-xs italic text-[#2C2324]/75 mt-2 leading-relaxed">
                      {settings.card_subtitle || 'Your Daily Healthy Matcha On The Go.'}
                    </p>
                  </div>

                  <motion.div
                    animate={
                      prefersReducedMotion
                        ? undefined
                        : { y: [0, -6, 0], rotate: [-2.5, 2.5, -2.5] }
                    }
                    transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut' }}
                    className="w-28 h-28 sm:w-32 sm:h-32 shrink-0 flex items-center justify-center"
                  >
                    {!mascotFailed ? (
                      <img
                        src={MASCOT_IMAGE_URL}
                        alt="macha.go mascot"
                        onError={() => setMascotFailed(true)}
                        className="w-full h-full object-contain drop-shadow-md"
                      />
                    ) : (
                      <div className="w-24 h-24 rounded-full bg-[#21472E]/10 flex items-center justify-center">
                        <StampMotifIcon icon={settings.stamp_icon} className="w-12 h-12 text-[#21472E]" />
                      </div>
                    )}
                  </motion.div>
                </div>

                <div className="flex items-end justify-between pt-3 border-t border-[#21472E]/12">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.18em] text-[#2C2324]/55">
                      MEMBER NAME
                    </p>
                    <p className="font-serif-editorial text-xl font-semibold text-[#21472E]">
                      {customer.full_name}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-bold text-[#21472E]">
                      {card.current_stamps} / {target} Stamps
                    </p>
                    <p className="text-[10px] text-[#2C2324]/60">Tap card to flip →</p>
                  </div>
                </div>
              </div>

              <div
                style={{ backgroundColor: darkSurface }}
                className="px-6 py-3 text-[#F2E4CA] flex items-center justify-between text-[10px] uppercase tracking-[0.2em]"
              >
                <span>SURABAYA • MATCHA BAR</span>
                <span>LIFETIME: {card.lifetime_stamps} CUPS</span>
              </div>
            </div>

            {/* ==================== BACK STAMP CARD ==================== */}
            <div
              style={{
                backgroundColor: darkSurface,
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                transform: 'rotateY(180deg)',
              }}
              className={`${
                !isFlipped ? 'pointer-events-none absolute inset-0' : 'relative'
              } overflow-hidden rounded-[28px] p-6 sm:p-7 text-[#F2E4CA] shadow-[0_22px_50px_-15px_rgba(33,71,46,0.38)] border border-[#F2E4CA]/15`}
            >
              {/* Interactive Foil Sheen on Dark Card */}
              {!prefersReducedMotion && (
                <motion.div
                  style={{
                    background: useTransform(
                      [sheenX, sheenY],
                      ([x, y]) =>
                        `radial-gradient(circle at ${x} ${y}, rgba(249,220,242,0.16), transparent 60%)`
                    ),
                  }}
                  className="pointer-events-none absolute inset-0 z-10"
                />
              )}

              {/* Sakura Petals Celebration */}
              <AnimatePresence>
                {isUnlocked && !prefersReducedMotion && (
                  <div className="pointer-events-none absolute inset-0 overflow-hidden z-20">
                    {SAKURA_PETALS.map((petal) => (
                      <motion.span
                        key={petal.id}
                        initial={{ opacity: 0, y: -12, rotate: 0 }}
                        animate={{
                          opacity: [0, 0.95, 0],
                          y: [0, 220],
                          rotate: petal.rotate,
                        }}
                        transition={{
                          duration: 2.8,
                          delay: petal.delay,
                          repeat: Infinity,
                          repeatDelay: 1.5,
                          ease: 'easeOut',
                        }}
                        style={{ left: petal.x }}
                        className="absolute top-2 w-3 h-2 rounded-full bg-[#F9DCF2] shadow-sm"
                      />
                    ))}
                  </div>
                )}
              </AnimatePresence>

              {/* Header */}
              <div className="relative flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <MachaLogo logoUrl={settings.logo_url} size="sm" light />
                  <span className="text-xs font-mono opacity-75">
                    {customer.membership_id}
                  </span>
                </div>
                <div className="text-right">
                  <span className="font-serif-editorial text-xl sm:text-2xl font-bold text-[#F2E4CA]">
                    {card.current_stamps} / {target}
                  </span>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="relative mt-3 h-2 w-full rounded-full bg-black/35 overflow-hidden p-0.5">
                <motion.div
                  initial={prefersReducedMotion ? false : { width: 0 }}
                  animate={{ width: `${progressPct}%` }}
                  transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                  style={{
                    backgroundColor: isUnlocked ? '#F9DCF2' : accentGreen,
                  }}
                  className="h-full rounded-full"
                />
              </div>

              {/* Stamp Grid with Ink-Slam & Ripple Ring */}
              <div className="relative mt-5 grid grid-cols-5 gap-2.5 sm:gap-3">
                {stampsArray.map((filled, idx) => {
                  const isRewardSlot = idx === target - 1;
                  const isNewestStamp = filled && idx === card.current_stamps - 1;

                  return (
                    <div
                      key={idx}
                      className={`aspect-square rounded-full flex flex-col items-center justify-center relative border transition-all overflow-hidden ${
                        filled
                          ? 'bg-[#F7F3EA] border-white/70 shadow-md'
                          : isRewardSlot
                          ? 'border-2 border-[#8EAF68] bg-black/25'
                          : 'border border-[#F2E4CA]/25 bg-black/20'
                      }`}
                    >
                      {/* Ripple Ring on Newest Stamp */}
                      {isNewestStamp && !prefersReducedMotion && (
                        <motion.span
                          initial={{ scale: 0.5, opacity: 0.85 }}
                          animate={{ scale: 1.75, opacity: 0 }}
                          transition={{ duration: 1.2, repeat: Infinity, repeatDelay: 1.2 }}
                          className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#8EAF68]"
                        />
                      )}

                      {filled ? (
                        <motion.div
                          initial={
                            prefersReducedMotion
                              ? false
                              : { scale: 2.1, opacity: 0, rotate: -22, y: -10 }
                          }
                          animate={{ scale: 1, opacity: 1, rotate: 0, y: 0 }}
                          transition={{
                            type: 'spring',
                            stiffness: 420,
                            damping: 18,
                            delay: previewMode ? 0 : idx * 0.05,
                          }}
                          className="w-full h-full flex items-center justify-center p-1.5"
                        >
                          {!mascotFailed ? (
                            <img
                              src={MASCOT_IMAGE_URL}
                              alt="macha.go stamp"
                              onError={() => setMascotFailed(true)}
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <StampMotifIcon
                              icon={settings.stamp_icon}
                              className="w-5 h-5 text-[#21472E]"
                            />
                          )}
                        </motion.div>
                      ) : isRewardSlot ? (
                        <div className="flex flex-col items-center justify-center text-center px-1">
                          <span className="text-[8px] font-extrabold uppercase leading-tight text-[#8EAF68]">
                            FREE
                            <br />
                            MATCHA
                          </span>
                        </div>
                      ) : (
                        <span className="text-sm font-semibold text-[#F2E4CA]/80">
                          {idx + 1}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Footer */}
              <div
                onClick={(e) => e.stopPropagation()}
                className="relative mt-5 pt-3.5 border-t border-[#F2E4CA]/15 flex items-center justify-between gap-2 text-xs"
              >
                <span className="font-medium text-[#F2E4CA]/90 truncate">
                  {isUnlocked
                    ? `Ready: ${settings.reward_name}`
                    : `${remaining} more cup${remaining === 1 ? '' : 's'} to unlock`}
                </span>
                <span className="font-semibold text-[#8EAF68] shrink-0">
                  {settings.reward_name || 'Free matcha'}
                </span>
              </div>

              {/* Redeem Button */}
              <AnimatePresence>
                {isUnlocked && onRedeemClick && (
                  <motion.div
                    onClick={(e) => e.stopPropagation()}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-4 relative z-20"
                  >
                    <motion.button
                      whileHover={prefersReducedMotion ? undefined : { scale: 1.02 }}
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                      type="button"
                      onClick={onRedeemClick}
                      disabled={redeeming}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#F9DCF2] text-[#21472E] font-bold text-sm flex items-center justify-center gap-2 shadow-md hover:opacity-95 disabled:opacity-60 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {redeeming ? 'Generating Code...' : 'Redeem Reward Now'}
                    </motion.button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
}
