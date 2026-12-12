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

  const config = (() => {
    if (isDefuse) {
      return {
        title: '解除コード切断！',
        subtitle: `解除 ${defuseCutCount} / ${totalDefuseRequired} · 再シャッフル発生`,
        border: 'border-emerald-400/70',
        bg: 'from-emerald-950/95 via-[#0F1B1A] to-[#0F1419]',
        backdrop: 'bg-emerald-950/45',
        accentText: 'text-emerald-300',
        img: CARD_ASSETS.defuse,
        icon: <ShieldCheck className="w-7 h-7 text-emerald-300" />,
        shake: false,
      };
    }
    if (isDetonate) {
      return {
        title: '起爆コード切断！',
        subtitle: `起爆 ${detonateCutCount} / ${totalDetonateRequired} · 警告！再シャッフル`,
        border: 'border-red-500/80',
        bg: 'from-red-950/95 via-[#1C1011] to-[#0F1419]',
        backdrop: 'bg-red-950/55',
        accentText: 'text-red-400',
        img: CARD_ASSETS.detonate,
        icon: <Flame className="w-7 h-7 text-red-400" />,
        shake: true,
      };
    }
    if (isStreak) {
      return {
        title: 'ダミー連続1周！',
        subtitle: '未公開の爆弾をすべて再シャッフル！',
        border: 'border-amber-400/75',
        bg: 'from-amber-950/95 via-[#1B1710] to-[#0F1419]',
        backdrop: 'bg-black/55',
        accentText: 'text-amber-300',
        img: CARD_ASSETS.dummy,
        icon: <RefreshCw className="w-7 h-7 text-amber-300" />,
        shake: false,
      };
    }
    return {
      title: 'ダミーコード',
      subtitle: '異常なし · 次のプレイヤーへ',
      border: 'border-slate-500/60',
      bg: 'from-slate-900/95 via-[#161D24] to-[#0F1419]',
      backdrop: 'bg-black/45',
      accentText: 'text-slate-200',
      img: CARD_ASSETS.dummy,
      icon: <Minus className="w-7 h-7 text-slate-300" />,
      shake: false,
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
          transition={{ duration: 0.18 }}
          onClick={onDismiss}
          className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${config.backdrop}`}
        >
          <motion.div
            initial={{ scale: 0.72, opacity: 0, y: 16 }}
            animate={
              config.shake
                ? {
                    scale: 1,
                    opacity: 1,
                    y: 0,
                    x: [0, -14, 14, -10, 10, -5, 5, 0],
                  }
                : { scale: 1, opacity: 1, y: 0 }
            }
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{
              scale: { type: 'spring', stiffness: 320, damping: 22 },
              x: { duration: 0.45, ease: 'easeInOut' },
            }}
            className={`w-full max-w-xs rounded-2xl border ${config.border} bg-gradient-to-b ${config.bg} p-5 text-center shadow-2xl cursor-pointer`}
          >
            <div className="flex items-center justify-center gap-2 text-xs text-slate-300">
              <Scissors className="w-3.5 h-3.5" />
              <span className="truncate">
                {event.actorName} → {event.targetName || '中央'}
              </span>
            </div>

            <motion.div
              initial={{ rotateY: 90 }}
              animate={{ rotateY: 0 }}
              transition={{ duration: 0.28 }}
              className="mx-auto mt-3 h-36 w-26 overflow-hidden rounded-lg border border-white/20 shadow-lg"
            >
              <img
                src={config.img}
                alt={config.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </motion.div>

            <div className="mt-3 flex items-center justify-center gap-1.5">
              {config.icon}
              <h3 className={`font-display text-2xl font-bold ${config.accentText}`}>
                {config.title}
              </h3>
            </div>

            <p className="mt-1.5 text-xs font-medium text-slate-300">
              {config.subtitle}
            </p>
            {event.extraDetonateTriggered && (
              <p className="mt-2 rounded-md border border-red-500/40 bg-red-950/70 px-2.5 py-1.5 text-xs font-bold text-red-300">
                特殊ルール発動！起爆コードが1本追加！
              </p>
            )}
            {event.bomberRevealedName && (
              <p className="mt-2 rounded-md border border-red-500/50 bg-red-950/80 px-2.5 py-1.5 text-xs font-bold text-red-200">
                特殊ルール発動！ボマーは「{event.bomberRevealedName}」！
              </p>
            )}
            <p className="mt-3 text-[11px] text-slate-500">タップして閉じる</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
