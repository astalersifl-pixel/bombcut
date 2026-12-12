import { useState } from 'react';
import { Flame, Minus, Scissors, ShieldCheck } from 'lucide-react';
import type { WireType } from '../types/game';

export const CARD_ASSETS = {
  closed: '/src/assets/images/bomb_device_closed_1796998548990.jpg',
  defuse: '/src/assets/images/wire_defuse_1796998552414.jpg',
  detonate: '/src/assets/images/wire_detonate_1796998550501.jpg',
  dummy: '/src/assets/images/wire_dummy_1796998550338.jpg',
  police: '/src/assets/images/role_police_1796998551650.jpg',
  bomber: '/src/assets/images/role_bomber_1796998550703.jpg',
} as const;

export const SCENE_ASSETS = {
  titleHero: '/src/assets/images/title_bomb_hero_1797085037972.jpg',
  titlePageBg: '/src/assets/images/title_page_bg_1797085945449.jpg',
  tableBg: '/src/assets/images/table_arena_bg_1797085039385.jpg',
} as const;

interface BombCardProps {
  wireType?: WireType;
  faceUp: boolean;
  slotNumber?: number;
  selected?: boolean;
  disabled?: boolean;
  interactive?: boolean;
  size?: 'sm' | 'md' | 'lg';
  actionHint?: string;
  onClick?: () => void;
}

const WIRE_META: Record<
  WireType,
  {
    label: string;
    borderClass: string;
    bgClass: string;
    textClass: string;
    img: string;
  }
> = {
  defuse: {
    label: '解除コード',
    borderClass: 'border-emerald-400/70',
    bgClass: 'bg-emerald-950/80',
    textClass: 'text-emerald-300',
    img: CARD_ASSETS.defuse,
  },
  detonate: {
    label: '起爆コード',
    borderClass: 'border-red-500/80',
    bgClass: 'bg-red-950/80',
    textClass: 'text-red-300',
    img: CARD_ASSETS.detonate,
  },
  dummy: {
    label: 'ダミー',
    borderClass: 'border-slate-500/60',
    bgClass: 'bg-slate-900/90',
    textClass: 'text-slate-300',
    img: CARD_ASSETS.dummy,
  },
};

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-16 h-22',
  md: 'w-22 h-30 sm:w-24 sm:h-32',
  lg: 'w-26 h-36 sm:w-28 sm:h-38',
};

export function BombCard({
  wireType,
  faceUp,
  slotNumber,
  selected = false,
  disabled = false,
  interactive = false,
  size = 'md',
  actionHint,
  onClick,
}: BombCardProps) {
  const [imgError, setImgError] = useState(false);
  const showFace = faceUp && wireType !== undefined;
  const meta = showFace && wireType ? WIRE_META[wireType] : null;
  const imgSrc = meta ? meta.img : CARD_ASSETS.closed;

  const renderFallbackIcon = () => {
    if (!showFace || !wireType) {
      return <Scissors className="w-5 h-5 text-slate-400" />;
    }
    if (wireType === 'defuse') {
      return <ShieldCheck className="w-6 h-6 text-emerald-400" />;
    }
    if (wireType === 'detonate') {
      return <Flame className="w-6 h-6 text-red-400" />;
    }
    return <Minus className="w-6 h-6 text-slate-400" />;
  };

  const baseBorder = selected
    ? 'border-amber-300 ring-2 ring-amber-400/90 animate-selected-glow'
    : meta
      ? meta.borderClass
      : 'border-white/15';

  const interactiveClasses = interactive && !disabled
    ? selected
      ? 'cursor-pointer -translate-y-2 scale-[1.06] z-10'
      : 'cursor-pointer hover:-translate-y-1.5 hover:scale-[1.03] hover:border-amber-400/80 hover:shadow-[0_8px_18px_rgba(0,0,0,0.45)] active:translate-y-0 active:scale-[0.98]'
    : '';

  const content = (
    <div
      className={`relative overflow-hidden rounded-lg border ${baseBorder} ${SIZE_CLASSES[size]} ${
        meta ? meta.bgClass : 'bg-[#161D24]'
      } ${interactiveClasses} ${disabled && !selected ? 'opacity-65' : ''} transition-[transform,opacity,border-color,box-shadow] duration-200 ease-out select-none flex flex-col justify-between shadow-md`}
    >
      {!imgError ? (
        <img
          src={imgSrc}
          alt={meta ? meta.label : '未開封の爆弾'}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-slate-800 to-slate-950">
          {renderFallbackIcon()}
        </div>
      )}

      {/* Subtle amber selection tint when highlighted */}
      {selected && (
        <div className="pointer-events-none absolute inset-0 bg-amber-400/15" />
      )}

      {/* Contrast scrim for legibility */}
      <div
        className={`absolute inset-0 ${
          showFace
            ? 'bg-gradient-to-t from-black/90 via-black/25 to-black/40'
            : 'bg-gradient-to-t from-black/85 via-transparent to-black/50'
        }`}
      />

      {/* Top row: slot index */}
      <div className="relative z-10 flex items-center justify-between px-1.5 pt-1">
        {slotNumber !== undefined ? (
          <span className="font-mono text-[11px] font-bold tabular-nums text-slate-100 drop-shadow">
            #{slotNumber}
          </span>
        ) : (
          <span />
        )}
        {selected && (
          <span className="font-mono text-[10px] font-bold text-amber-300 drop-shadow">
            選択中
          </span>
        )}
      </div>

      {/* Bottom row: explicit non-hue label */}
      <div className="relative z-10 px-1.5 pb-1.5 text-center">
        {meta ? (
          <div className={`flex items-center justify-center gap-1 text-[11px] font-bold ${meta.textClass}`}>
            {wireType === 'defuse' && <ShieldCheck className="w-3.5 h-3.5 shrink-0" />}
            {wireType === 'detonate' && <Flame className="w-3.5 h-3.5 shrink-0" />}
            {wireType === 'dummy' && <Minus className="w-3.5 h-3.5 shrink-0" />}
            <span className="truncate">{meta.label}</span>
          </div>
        ) : (
          <div className={`text-[11px] font-semibold truncate ${selected ? 'text-amber-200' : 'text-slate-300'}`}>
            {selected ? '選択中' : actionHint || '爆弾'}
          </div>
        )}
      </div>
    </div>
  );

  if (onClick && interactive) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className="focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-lg"
      >
        {content}
      </button>
    );
  }

  return content;
}

