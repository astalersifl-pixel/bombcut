import { AnimatePresence, motion } from 'motion/react';
import { Flame, Minus, RefreshCw, Scissors, ShieldCheck } from 'lucide-react';
import type { LastEvent, Role } from '../types/game';
import { CARD_ASSETS } from './BombCard';

interface RoleRevealOverlayProps {
  visible: boolean;
  role?: Role;
  defuseRequired: number;
  detonateRequired: number;
  onDismiss: () => void;
}

export function RoleRevealOverlay({
  visible,
  role,
  defuseRequired,
  detonateRequired,
  onDismiss,
}: RoleRevealOverlayProps) {
  const isBomber = role === 'bomber';

  return (
    <AnimatePresence>
      {visible && role && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={onDismiss}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="役職発表"
        >
          <motion.div
            initial={{ scale: 0.8, opacity: 0, y: 24 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.92, opacity: 0, y: -12 }}
            transition={{ type: 'spring', stiffness: 280, damping: 22 }}
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full max-w-sm overflow-hidden rounded-2xl border p-6 text-center shadow-2xl ${
              isBomber
                ? 'border-red-500/60 bg-gradient-to-b from-red-950/95 via-[#181214] to-[#0F1419]'
                : 'border-emerald-400/60 bg-gradient-to-b from-emerald-950/95 via-[#111A1B] to-[#0F1419]'
            }`}
          >
            <motion.p
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-xs font-semibold tracking-widest text-slate-300"
            >
              あなたの役職は
            </motion.p>

            <motion.div
              initial={{ scale: 0.6, rotate: -6, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 240, damping: 18, delay: 0.15 }}
              className="mx-auto mt-4 h-36 w-36 overflow-hidden rounded-xl border-2 border-white/20 shadow-lg"
            >
              <img
                src={isBomber ? CARD_ASSETS.bomber : CARD_ASSETS.police}
                alt={isBomber ? 'ボマー' : 'ポリス'}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </motion.div>

            <motion.h2
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.28, duration: 0.25 }}
              className={`mt-4 font-display text-4xl font-bold tracking-tight ${
                isBomber ? 'text-red-400' : 'text-emerald-300'
              }`}
            >
              {isBomber ? 'ボマー' : 'ポリス'}
            </motion.h2>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.38 }}
              className="mt-3 text-sm leading-relaxed text-slate-200"
            >
              {isBomber
                ? `起爆コードを ${detonateRequired}本 切らせれば勝利！`
                : `解除コードを ${defuseRequired}本 すべて切れば勝利！`}
            </motion.p>

            <motion.button
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.45 }}
              type="button"
              onClick={onDismiss}
              className={`mt-6 w-full rounded-lg px-5 py-3 text-sm font-bold transition-colors ${
                isBomber
                  ? 'bg-red-600 text-white hover:bg-red-500'
                  : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
              }`}
            >
              確認して始める
            </motion.button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface WireCutOverlayProps {
  event: LastEvent | null;
  defuseCutCount: number;
  totalDefuseRequired: number;
  detonateCutCount: number;
  totalDetonateRequired: number;
  onDismiss: () => void;
}

const SPARK_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

export function WireCutOverlay({
  event,
  defuseCutCount,
  totalDefuseRequired,
  detonateCutCount,
  totalDetonateRequired,
  onDismiss,
}: WireCutOverlayProps) {
  const isDummy = event?.kind === 'cut_dummy';
  const isDefuse = event?.kind === 'cut_defuse';
  const isDetonate = event?.kind === 'cut_detonate';
  const isStreak = event?.kind === 'dummy_streak_reshuffle';
  const shouldShow = Boolean(event && (isDummy || isDefuse || isDetonate || isStreak));

  const durationSec = isDummy ? 1.55 : 2.25;

  const config = (() => {
    if (isDefuse) {
      return {
        title: '解除コード切断！',
        subtitle: `解除 ${defuseCutCount} / ${totalDefuseRequired} · 再シャッフルへ`,
        border: 'border-emerald-400/75',
        bg: 'from-emerald-950/95 via-[#0F1B1A] to-[#0F1419]',
        backdrop: 'bg-emerald-950/50',
        flashColor: 'bg-emerald-300/35',
        ringColor: 'border-emerald-300/75',
        sparkColor: 'bg-emerald-300',
        slashColor: 'from-transparent via-emerald-200 to-transparent',
        barColor: 'bg-emerald-400',
        accentText: 'text-emerald-300',
        img: CARD_ASSETS.defuse,
        icon: <ShieldCheck className="w-6 h-6 text-emerald-300" />,
        shake: false,
        showSparks: true,
        showDualRing: true,
      };
    }
    if (isDetonate) {
      return {
        title: '起爆コード切断！',
        subtitle: `起爆 ${detonateCutCount} / ${totalDetonateRequired} · 警告！再シャッフル`,
        border: 'border-red-500/85',
        bg: 'from-red-950/95 via-[#1C1011] to-[#0F1419]',
        backdrop: 'bg-red-950/60',
        flashColor: 'bg-red-500/40',
        ringColor: 'border-red-400/85',
        sparkColor: 'bg-orange-400',
        slashColor: 'from-transparent via-amber-200 to-transparent',
        barColor: 'bg-red-500',
        accentText: 'text-red-400',
        img: CARD_ASSETS.detonate,
        icon: <Flame className="w-6 h-6 text-red-400" />,
        shake: true,
        showSparks: true,
        showDualRing: true,
      };
    }
    if (isStreak) {
      return {
        title: 'ダミー連続1周！',
        subtitle: '未公開の爆弾をすべて再シャッフル！',
        border: 'border-amber-400/80',
        bg: 'from-amber-950/95 via-[#1B1710] to-[#0F1419]',
        backdrop: 'bg-black/60',
        flashColor: 'bg-amber-300/25',
        ringColor: 'border-amber-300/75',
        sparkColor: 'bg-amber-300',
        slashColor: 'from-transparent via-amber-200 to-transparent',
        barColor: 'bg-amber-400',
        accentText: 'text-amber-300',
        img: CARD_ASSETS.dummy,
        icon: <RefreshCw className="w-6 h-6 text-amber-300" />,
        shake: false,
        showSparks: true,
        showDualRing: true,
      };
    }
    return {
      title: 'ダミーコード',
      subtitle: '異常なし · 次のプレイヤーへ',
      border: 'border-slate-500/65',
      bg: 'from-slate-900/95 via-[#161D24] to-[#0F1419]',
      backdrop: 'bg-black/50',
      flashColor: 'bg-white/15',
      ringColor: 'border-slate-400/45',
      sparkColor: 'bg-slate-300',
      slashColor: 'from-transparent via-slate-100 to-transparent',
      barColor: 'bg-slate-400',
      accentText: 'text-slate-200',
      img: CARD_ASSETS.dummy,
      icon: <Minus className="w-6 h-6 text-slate-300" />,
      shake: false,
      showSparks: false,
      showDualRing: false,
    };
  })();

  return (
    <AnimatePresence>
      {shouldShow && event && (
        <motion.div
          key={event.seq}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onDismiss}
          className={`fixed inset-0 z-50 flex items-center justify-center overflow-hidden p-4 ${config.backdrop} backdrop-blur-[2px]`}
        >
          {/* Full-screen impact flash */}
          <motion.div
            initial={{ opacity: 0.85 }}
            animate={{ opacity: 0 }}
            transition={{ duration: isDetonate ? 0.5 : 0.32, ease: 'easeOut' }}
            className={`pointer-events-none absolute inset-0 ${config.flashColor}`}
          />

          {/* Expanding shockwave rings */}
          <motion.div
            initial={{ scale: 0.35, opacity: 0.9 }}
            animate={{ scale: isDetonate ? 2.5 : 2.0, opacity: 0 }}
            transition={{ duration: isDetonate ? 0.65 : 0.55, ease: [0.16, 1, 0.3, 1] }}
            className={`pointer-events-none absolute h-56 w-56 rounded-full border-2 ${config.ringColor}`}
          />
          {config.showDualRing && (
            <motion.div
              initial={{ scale: 0.2, opacity: 0.85 }}
              animate={{ scale: 2.9, opacity: 0 }}
              transition={{ duration: 0.85, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
              className={`pointer-events-none absolute h-56 w-56 rounded-full border ${config.ringColor}`}
            />
          )}

          {/* Diagonal slash streak sweeping across viewport */}
          <motion.div
            initial={{ opacity: 0, scaleX: 0, x: -120, rotate: -22 }}
            animate={{ opacity: [0, 1, 0], scaleX: [0.2, 1.35, 1.6], x: [0, 18, 90] }}
            transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
            className={`pointer-events-none absolute h-1.5 w-[130vw] bg-gradient-to-r ${config.slashColor}`}
          />

          {/* Main Reveal Card */}
          <motion.div
            initial={{ scale: 0.72, opacity: 0, y: 18 }}
            animate={
              config.shake
                ? {
                    scale: 1,
                    opacity: 1,
                    y: [0, -8, 6, -5, 4, 0],
                    x: [0, -18, 18, -14, 14, -8, 8, -3, 0],
                    rotate: [0, -2.5, 2.5, -1.5, 1.5, 0],
                  }
                : { scale: 1, opacity: 1, y: 0 }
            }
            exit={{ scale: 0.92, opacity: 0, y: -10 }}
            transition={{
              scale: { type: 'spring', stiffness: 320, damping: 22 },
              x: { duration: 0.52, ease: 'easeInOut' },
              y: { duration: 0.52, ease: 'easeInOut' },
              rotate: { duration: 0.52, ease: 'easeInOut' },
            }}
            className={`relative w-full max-w-xs overflow-hidden rounded-2xl border ${config.border} bg-gradient-to-b ${config.bg} p-5 text-center shadow-2xl cursor-pointer`}
          >
            {/* Radial spark bursts on impactful cuts */}
            {config.showSparks && (
              <div className="pointer-events-none absolute left-1/2 top-28 -translate-x-1/2 -translate-y-1/2">
                {SPARK_ANGLES.map((deg, idx) => (
                  <motion.span
                    key={deg}
                    initial={{ opacity: 0, scaleY: 0, rotate: deg, y: 0 }}
                    animate={{
                      opacity: [0, 1, 0],
                      scaleY: [0.4, 1.2, 0.2],
                      y: [0, idx % 2 === 0 ? -96 : -78],
                    }}
                    transition={{
                      duration: isDetonate ? 0.55 : 0.45,
                      delay: 0.12 + (idx % 3) * 0.03,
                      ease: 'easeOut',
                    }}
                    className={`absolute block h-6 w-1 origin-bottom rounded-full ${config.sparkColor}`}
                  />
                ))}
              </div>
            )}

            <div className="flex items-center justify-center gap-2 text-xs text-slate-300">
              <motion.span
                initial={{ rotate: -25, scale: 0.7 }}
                animate={{ rotate: [0, -35, 0], scale: [1, 1.2, 1] }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
              >
                <Scissors className="w-3.5 h-3.5" />
              </motion.span>
              <span className="truncate">
                {event.actorName} → {event.targetName || '中央'}
              </span>
            </div>

            {/* 3D Flip Card with Scissor Slash */}
            <div className="perspective-scene relative mx-auto mt-3 h-36 w-26">
              <motion.div
                initial={{ rotateY: 110, scale: 0.85 }}
                animate={{ rotateY: [110, -10, 0], scale: [0.85, 1.07, 1] }}
                transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
                className="relative h-full w-full overflow-hidden rounded-lg border border-white/25 shadow-xl preserve-3d"
              >
                <img
                  src={config.img}
                  alt={config.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                {/* Scissor snip flash across card */}
                <motion.div
                  initial={{ opacity: 0.9, scaleX: 0, rotate: -30 }}
                  animate={{ opacity: [0.9, 1, 0], scaleX: [0, 1.6, 2], rotate: -30 }}
                  transition={{ duration: 0.35, ease: 'easeOut' }}
                  className={`pointer-events-none absolute left-0 top-1/2 h-1 w-full bg-gradient-to-r ${config.slashColor}`}
                />
              </motion.div>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: 0.2, duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="mt-3.5 flex items-center justify-center gap-1.5"
            >
              {config.icon}
              <h3 className={`font-display text-2xl font-bold ${config.accentText}`}>
                {config.title}
              </h3>
            </motion.div>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.28 }}
              className="mt-1.5 text-xs font-medium text-slate-300"
            >
              {config.subtitle}
            </motion.p>

            {event.extraDetonateTriggered && (
              <motion.p
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.35 }}
                className="mt-2 rounded-md border border-red-500/45 bg-red-950/75 px-2.5 py-1.5 text-xs font-bold text-red-300"
              >
                特殊ルール発動！起爆コードが1本追加！
              </motion.p>
            )}
            {event.bomberRevealedName && (
              <motion.p
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.38 }}
                className="mt-2 rounded-md border border-red-500/55 bg-red-950/85 px-2.5 py-1.5 text-xs font-bold text-red-200"
              >
                特殊ルール発動！ボマーは「{event.bomberRevealedName}」！
              </motion.p>
            )}
            <p className="mt-3 text-[11px] text-slate-500">タップして閉じる</p>

            {/* Auto-dismiss progress bar */}
            <motion.div
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: durationSec, ease: 'linear' }}
              className={`absolute bottom-0 left-0 h-1 w-full origin-left ${config.barColor}`}
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface ShuffleOverlayProps {
  visible: boolean;
  reasonLabel: string;
  subLabel: string;
  onDismiss: () => void;
}

const SHUFFLE_CARDS = [-2, -1, 0, 1, 2, 3];

export function ShuffleOverlay({
  visible,
  reasonLabel,
  subLabel,
  onDismiss,
}: ShuffleOverlayProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onDismiss}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="爆弾シャッフル中"
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.92, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-xs overflow-hidden rounded-2xl border border-amber-400/50 bg-[#141A21]/95 px-6 py-6 text-center shadow-2xl cursor-pointer"
          >
            {/* Subtle spinning ring behind deck */}
            <motion.div
              initial={{ rotate: 0, opacity: 0.35 }}
              animate={{ rotate: 360, opacity: [0.3, 0.65, 0.3] }}
              transition={{ duration: 1.15, ease: 'easeInOut' }}
              className="pointer-events-none mx-auto absolute left-1/2 top-[92px] h-32 w-32 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-amber-400/50"
            />

            {/* Riffle / Fan / Gather Card Stack */}
            <div className="perspective-scene relative mx-auto h-32 w-48 flex items-center justify-center">
              {SHUFFLE_CARDS.map((slot, idx) => {
                const isEven = idx % 2 === 0;
                const spreadX = isEven ? -56 - (idx * 4) : 56 + (idx * 4);
                const fanAngle = slot * 11 - 5;
                return (
                  <motion.div
                    key={slot}
                    initial={{ x: 0, y: 0, rotate: slot * 2, scale: 0.92, opacity: 0.9 }}
                    animate={{
                      x: [0, spreadX, isEven ? 24 : -24, 0, slot * 18 - 9, 0],
                      y: [0, -10, isEven ? -18 : 6, 0, Math.abs(slot) * -4, 0],
                      rotate: [slot * 2, isEven ? -18 : 18, isEven ? 10 : -10, 0, fanAngle, 0],
                      scale: [0.95, 1.02, 0.98, 1.04, 1, 0.98],
                      opacity: [0.9, 1, 1, 1, 1, 0.95],
                    }}
                    transition={{
                      duration: 1.05,
                      delay: idx * 0.03,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="absolute h-24 w-16 overflow-hidden rounded-lg border border-amber-300/45 bg-[#161D24] shadow-xl"
                    style={{ zIndex: idx }}
                  >
                    <img
                      src={CARD_ASSETS.closed}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/30" />
                  </motion.div>
                );
              })}
            </div>

            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="mt-3 flex items-center justify-center gap-2 text-amber-300"
            >
              <motion.span
                animate={{ rotate: 360 }}
                transition={{ duration: 0.95, ease: 'linear', repeat: 1 }}
                className="inline-flex"
              >
                <RefreshCw className="w-4 h-4" />
              </motion.span>
              <h3 className="font-display text-lg font-bold tracking-tight">
                {reasonLabel}
              </h3>
            </motion.div>

            <p className="mt-1 text-xs text-slate-300">{subLabel}</p>

            <motion.div
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: 1.15, ease: 'linear' }}
              className="absolute bottom-0 left-0 h-1 w-full origin-left bg-amber-400"
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
