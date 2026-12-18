import { AvatarId, GameType } from '../types/game';

export function PixelLogo({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
      {/* Jigsaw-piece inspired pixel block for JOGAK */}
      <rect x="3" y="2" width="10" height="12" fill="#23476C" />
      <rect x="2" y="3" width="12" height="10" fill="#23476C" />
      <rect x="6" y="1" width="4" height="2" fill="#23476C" />
      <rect x="13" y="6" width="2" height="4" fill="#23476C" />
      <rect x="4" y="3" width="8" height="10" fill="#FDE68A" />
      <rect x="3" y="4" width="10" height="8" fill="#FBBF24" />
      <rect x="7" y="2" width="2" height="2" fill="#FDE68A" />
      <rect x="12" y="7" width="2" height="2" fill="#F59E0B" />
      <rect x="4" y="4" width="3" height="2" fill="#FEF3C7" />
      {/* Pixel J */}
      <rect x="8" y="5" width="2" height="5" fill="#1E3F61" />
      <rect x="6" y="9" width="2" height="2" fill="#1E3F61" />
      <rect x="5" y="8" width="1" height="2" fill="#1E3F61" />
    </svg>
  );
}

export function PixelCloud({ className = 'w-24 h-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
      <rect x="10" y="3" width="9" height="2" fill="#FFFFFF" />
      <rect x="8" y="5" width="14" height="2" fill="#FFFFFF" />
      <rect x="5" y="7" width="21" height="3" fill="#FFFFFF" />
      <rect x="3" y="10" width="26" height="3" fill="#F2F9FF" />
      <rect x="5" y="13" width="22" height="1" fill="#CBE5FB" />
      <rect x="11" y="4" width="4" height="1" fill="#FFFFFF" />
    </svg>
  );
}

export function PixelSparkle({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 8 8" shapeRendering="crispEdges" className={className} aria-hidden="true">
      <rect x="3" y="0" width="2" height="8" fill="#FFFFFF" />
      <rect x="0" y="3" width="8" height="2" fill="#FFFFFF" />
      <rect x="3" y="3" width="2" height="2" fill="#FEF08A" />
    </svg>
  );
}

const AVATAR_PALETTES: Record<
  AvatarId,
  { bg: string; ear: string; inner: string; face: string; cheek: string; accent: string }
> = {
  cat: { bg: '#FFF1D6', ear: '#F6C28B', inner: '#F79CA8', face: '#FDE2BE', cheek: '#F9A8B8', accent: '#E09F5A' },
  dog: { bg: '#FDEBD0', ear: '#B97A45', inner: '#9C6233', face: '#F5CBA7', cheek: '#F1948A', accent: '#7E4F26' },
  rabbit: { bg: '#FDE8F0', ear: '#FFFFFF', inner: '#F9B4C8', face: '#FFFFFF', cheek: '#F9A8C0', accent: '#E28AA8' },
  bear: { bg: '#EDE0D4', ear: '#8D5B4C', inner: '#C49A84', face: '#A9745B', cheek: '#E5989B', accent: '#6B4235' },
  penguin: { bg: '#DCF1FF', ear: '#3E6B99', inner: '#6293C2', face: '#FFFFFF', cheek: '#FCA5A5', accent: '#F59E0B' },
  fox: { bg: '#FFE6D5', ear: '#E8743B', inner: '#4A2C2A', face: '#F28F4E', cheek: '#FDE68A', accent: '#FFFFFF' },
};

export function PixelAvatar({
  avatar,
  className = 'w-8 h-8',
}: {
  avatar: AvatarId;
  className?: string;
}) {
  const p = AVATAR_PALETTES[avatar] ?? AVATAR_PALETTES.cat;
  return (
    <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={`${className} shrink-0`} aria-hidden="true">
      <rect x="0" y="0" width="16" height="16" fill={p.bg} />
      {/* Ears */}
      {avatar === 'rabbit' ? (
        <>
          <rect x="4" y="1" width="2" height="5" fill="#2A4365" />
          <rect x="10" y="1" width="2" height="5" fill="#2A4365" />
          <rect x="4" y="2" width="2" height="4" fill={p.ear} />
          <rect x="10" y="2" width="2" height="4" fill={p.ear} />
          <rect x="5" y="2" width="1" height="3" fill={p.inner} />
          <rect x="10" y="2" width="1" height="3" fill={p.inner} />
        </>
      ) : avatar === 'penguin' ? (
        <>
          <rect x="4" y="3" width="8" height="2" fill={p.ear} />
          <rect x="3" y="5" width="10" height="8" fill={p.ear} />
        </>
      ) : (
        <>
          <rect x="3" y="2" width="3" height="4" fill={p.ear} />
          <rect x="10" y="2" width="3" height="4" fill={p.ear} />
          <rect x="4" y="3" width="1" height="2" fill={p.inner} />
          <rect x="11" y="3" width="1" height="2" fill={p.inner} />
        </>
      )}
      {/* Head */}
      <rect x="4" y="5" width="8" height="8" fill={p.face} />
      <rect x="3" y="6" width="10" height="6" fill={avatar === 'penguin' ? p.ear : p.face} />
      {avatar === 'penguin' && <rect x="4" y="6" width="8" height="6" fill="#FFFFFF" />}
      {avatar === 'fox' && (
        <>
          <rect x="3" y="10" width="3" height="2" fill="#FFFFFF" />
          <rect x="10" y="10" width="3" height="2" fill="#FFFFFF" />
          <rect x="5" y="11" width="6" height="2" fill="#FFFFFF" />
        </>
      )}
      {avatar === 'bear' && <rect x="6" y="9" width="4" height="3" fill="#DEC0AC" />}
      {avatar === 'cat' && (
        <>
          <rect x="7" y="5" width="2" height="1" fill={p.accent} />
          <rect x="3" y="9" width="1" height="1" fill={p.accent} />
          <rect x="12" y="9" width="1" height="1" fill={p.accent} />
        </>
      )}
      {/* Eyes */}
      <rect x="5" y="8" width="2" height="2" fill="#1F2937" />
      <rect x="9" y="8" width="2" height="2" fill="#1F2937" />
      <rect x="5" y="8" width="1" height="1" fill="#FFFFFF" />
      <rect x="9" y="8" width="1" height="1" fill="#FFFFFF" />
      {/* Cheeks */}
      <rect x="4" y="10" width="1" height="1" fill={p.cheek} />
      <rect x="11" y="10" width="1" height="1" fill={p.cheek} />
      {/* Nose / beak */}
      <rect x="7" y="10" width="2" height="1" fill={avatar === 'penguin' ? '#F59E0B' : '#374151'} />
      {/* Crisp outer border */}
      <rect x="0" y="0" width="16" height="1" fill="#3B628A" />
      <rect x="0" y="15" width="16" height="1" fill="#3B628A" />
      <rect x="0" y="0" width="1" height="16" fill="#3B628A" />
      <rect x="15" y="0" width="1" height="16" fill="#3B628A" />
    </svg>
  );
}

export function DaifugoBanner({ className = 'w-full h-36' }: { className?: string }) {
  return (
    <svg viewBox="0 0 180 104" shapeRendering="crispEdges" className={className} aria-hidden="true">
      {/* Soft sky background */}
      <rect width="180" height="104" fill="#A6D1F6" />
      <rect y="0" width="180" height="24" fill="#94C5F1" />
      <rect y="78" width="180" height="26" fill="#77A9D7" />
      <rect y="78" width="180" height="2" fill="#46729D" />
      {/* Sparkles */}
      <rect x="24" y="20" width="2" height="8" fill="#FEF08A" />
      <rect x="21" y="23" width="8" height="2" fill="#FEF08A" />
      <rect x="152" y="18" width="2" height="10" fill="#FEF08A" />
      <rect x="148" y="22" width="10" height="2" fill="#FEF08A" />
      <rect x="140" y="48" width="2" height="6" fill="#FFFFFF" />
      <rect x="138" y="50" width="6" height="2" fill="#FFFFFF" />
      {/* Back fanned card 1 (left) */}
      <rect x="38" y="28" width="32" height="44" fill="#294D73" />
      <rect x="40" y="30" width="28" height="40" fill="#F8FAFC" />
      <rect x="44" y="34" width="4" height="6" fill="#1E293B" />
      <rect x="50" y="46" width="8" height="8" fill="#1E293B" />
      <rect x="52" y="44" width="4" height="2" fill="#1E293B" />
      <rect x="53" y="54" width="2" height="4" fill="#1E293B" />
      {/* Back fanned card 2 (gold court K) */}
      <rect x="64" y="18" width="34" height="48" fill="#294D73" />
      <rect x="66" y="20" width="30" height="44" fill="#FFFDF5" />
      <rect x="70" y="24" width="22" height="36" fill="#FDE68A" />
      <rect x="74" y="28" width="14" height="6" fill="#F59E0B" />
      <rect x="74" y="26" width="2" height="2" fill="#F59E0B" />
      <rect x="80" y="25" width="2" height="3" fill="#F59E0B" />
      <rect x="86" y="26" width="2" height="2" fill="#F59E0B" />
      <rect x="76" y="34" width="10" height="10" fill="#FDE2BE" />
      <rect x="78" y="38" width="2" height="2" fill="#1F2937" />
      <rect x="82" y="38" width="2" height="2" fill="#1F2937" />
      <rect x="73" y="44" width="16" height="14" fill="#DC2626" />
      <rect x="79" y="44" width="4" height="14" fill="#FBBF24" />
      {/* Back fanned card 3 (Spade 2) */}
      <rect x="92" y="22" width="34" height="48" fill="#294D73" />
      <rect x="94" y="24" width="30" height="44" fill="#FFFFFF" />
      <rect x="108" y="38" width="4" height="2" fill="#1E293B" />
      <rect x="106" y="40" width="8" height="4" fill="#1E293B" />
      <rect x="104" y="44" width="12" height="4" fill="#1E293B" />
      <rect x="109" y="48" width="2" height="6" fill="#1E293B" />
      <rect x="106" y="54" width="8" height="2" fill="#1E293B" />
      {/* Front card (Heart A) */}
      <rect x="114" y="30" width="32" height="44" fill="#294D73" />
      <rect x="116" y="32" width="28" height="40" fill="#FFFFFF" />
      <rect x="124" y="44" width="4" height="4" fill="#DC2626" />
      <rect x="132" y="44" width="4" height="4" fill="#DC2626" />
      <rect x="124" y="48" width="12" height="4" fill="#DC2626" />
      <rect x="126" y="52" width="8" height="3" fill="#DC2626" />
      <rect x="128" y="55" width="4" height="3" fill="#DC2626" />
      {/* 3 Pixel Medals on shelf */}
      {/* Gold */}
      <rect x="64" y="82" width="10" height="6" fill="#DC2626" />
      <rect x="63" y="88" width="12" height="12" fill="#78350F" />
      <rect x="65" y="90" width="8" height="8" fill="#FBBF24" />
      <rect x="67" y="92" width="4" height="4" fill="#FEF08A" />
      {/* Silver */}
      <rect x="86" y="82" width="10" height="6" fill="#2563EB" />
      <rect x="85" y="88" width="12" height="12" fill="#334155" />
      <rect x="87" y="90" width="8" height="8" fill="#CBD5E1" />
      <rect x="89" y="92" width="4" height="4" fill="#FFFFFF" />
      {/* Bronze */}
      <rect x="108" y="82" width="10" height="6" fill="#7C3AED" />
      <rect x="107" y="88" width="12" height="12" fill="#451A03" />
      <rect x="109" y="90" width="8" height="8" fill="#D97706" />
      <rect x="111" y="92" width="4" height="4" fill="#FDBA74" />
    </svg>
  );
}

export function DoudizhuBanner({ className = 'w-full h-36' }: { className?: string }) {
  return (
    <svg viewBox="0 0 180 104" shapeRendering="crispEdges" className={className} aria-hidden="true">
      <rect width="180" height="104" fill="#A6D1F6" />
      <rect y="0" width="180" height="24" fill="#94C5F1" />
      <rect y="78" width="180" height="26" fill="#77A9D7" />
      <rect y="78" width="180" height="2" fill="#46729D" />
      {/* Left Landlord (지주) card */}
      <rect x="26" y="24" width="22" height="32" fill="#294D73" />
      <rect x="28" y="26" width="18" height="28" fill="#FFFFFF" />
      <rect x="33" y="34" width="8" height="8" fill="#DC2626" />
      {/* Landlord Character */}
      <rect x="44" y="26" width="24" height="6" fill="#FBBF24" />
      <rect x="44" y="22" width="4" height="4" fill="#FBBF24" />
      <rect x="54" y="20" width="4" height="6" fill="#FBBF24" />
      <rect x="64" y="22" width="4" height="4" fill="#FBBF24" />
      <rect x="46" y="32" width="20" height="18" fill="#FDE2BE" />
      <rect x="46" y="32" width="20" height="4" fill="#78350F" />
      <rect x="50" y="38" width="3" height="3" fill="#1F2937" />
      <rect x="59" y="38" width="3" height="3" fill="#1F2937" />
      <rect x="46" y="44" width="20" height="8" fill="#78350F" />
      <rect x="52" y="44" width="8" height="3" fill="#FDE2BE" />
      <rect x="40" y="52" width="32" height="26" fill="#B91C1C" />
      <rect x="52" y="52" width="8" height="26" fill="#FBBF24" />
      <rect x="40" y="52" width="4" height="26" fill="#7F1D1D" />
      <rect x="68" y="52" width="4" height="26" fill="#7F1D1D" />
      {/* VS block in center */}
      <rect x="78" y="38" width="24" height="18" fill="#23476C" />
      <rect x="80" y="40" width="20" height="14" fill="#FEF08A" />
      {/* V */}
      <rect x="83" y="43" width="2" height="6" fill="#23476C" />
      <rect x="87" y="43" width="2" height="6" fill="#23476C" />
      <rect x="85" y="49" width="2" height="2" fill="#23476C" />
      {/* S */}
      <rect x="92" y="43" width="5" height="2" fill="#23476C" />
      <rect x="92" y="45" width="2" height="2" fill="#23476C" />
      <rect x="92" y="46" width="5" height="2" fill="#23476C" />
      <rect x="95" y="48" width="2" height="2" fill="#23476C" />
      <rect x="92" y="49" width="5" height="2" fill="#23476C" />
      {/* Right Farmer (소작농) card */}
      <rect x="132" y="24" width="22" height="32" fill="#294D73" />
      <rect x="134" y="26" width="18" height="28" fill="#FFFFFF" />
      <rect x="139" y="34" width="8" height="8" fill="#1E293B" />
      {/* Straw Hat Farmer */}
      <rect x="108" y="22" width="20" height="8" fill="#FDE047" />
      <rect x="102" y="29" width="32" height="5" fill="#EAB308" />
      <rect x="108" y="28" width="20" height="2" fill="#DC2626" />
      <rect x="109" y="34" width="18" height="18" fill="#FDE2BE" />
      <rect x="113" y="40" width="3" height="3" fill="#1F2937" />
      <rect x="121" y="40" width="3" height="3" fill="#1F2937" />
      <rect x="116" y="46" width="5" height="2" fill="#B45309" />
      <rect x="104" y="52" width="28" height="26" fill="#2563EB" />
      <rect x="109" y="52" width="18" height="10" fill="#93C5FD" />
      <rect x="109" y="52" width="3" height="14" fill="#1D4ED8" />
      <rect x="124" y="52" width="3" height="14" fill="#1D4ED8" />
      {/* 1 vs 2 silhouettes */}
      <rect x="64" y="84" width="10" height="10" fill="#FBBF24" />
      <rect x="62" y="94" width="14" height="6" fill="#FBBF24" />
      <rect x="88" y="88" width="4" height="4" fill="#FFFFFF" />
      <rect x="102" y="84" width="10" height="10" fill="#DBEAFE" />
      <rect x="100" y="94" width="14" height="6" fill="#DBEAFE" />
      <rect x="118" y="84" width="10" height="10" fill="#DBEAFE" />
      <rect x="116" y="94" width="14" height="6" fill="#DBEAFE" />
    </svg>
  );
}

export function YachtBanner({ className = 'w-full h-36' }: { className?: string }) {
  return (
    <svg viewBox="0 0 180 104" shapeRendering="crispEdges" className={className} aria-hidden="true">
      <rect width="180" height="104" fill="#A6D1F6" />
      <rect y="0" width="180" height="24" fill="#94C5F1" />
      <rect y="78" width="180" height="26" fill="#77A9D7" />
      <rect y="78" width="180" height="2" fill="#46729D" />
      {/* Motion arcs */}
      <rect x="26" y="24" width="16" height="2" fill="#E0F2FE" />
      <rect x="42" y="26" width="12" height="2" fill="#E0F2FE" />
      <rect x="54" y="28" width="6" height="2" fill="#E0F2FE" />
      {/* Die 1 (top) */}
      <rect x="60" y="26" width="28" height="28" fill="#23476C" />
      <rect x="62" y="28" width="24" height="24" fill="#FFFFFF" />
      <rect x="62" y="48" width="24" height="4" fill="#CBD5E1" />
      <rect x="82" y="28" width="4" height="24" fill="#CBD5E1" />
      <rect x="72" y="38" width="4" height="4" fill="#DC2626" />
      {/* Die 2 (bottom left) */}
      <rect x="30" y="54" width="28" height="28" fill="#23476C" />
      <rect x="32" y="56" width="24" height="24" fill="#FFFFFF" />
      <rect x="32" y="76" width="24" height="4" fill="#CBD5E1" />
      <rect x="36" y="60" width="4" height="4" fill="#1E3A5F" />
      <rect x="48" y="60" width="4" height="4" fill="#1E3A5F" />
      <rect x="42" y="66" width="4" height="4" fill="#1E3A5F" />
      <rect x="36" y="72" width="4" height="4" fill="#1E3A5F" />
      <rect x="48" y="72" width="4" height="4" fill="#1E3A5F" />
      {/* Die 3 (bottom mid) */}
      <rect x="68" y="62" width="28" height="28" fill="#23476C" />
      <rect x="70" y="64" width="24" height="24" fill="#FFFFFF" />
      <rect x="70" y="84" width="24" height="4" fill="#CBD5E1" />
      <rect x="74" y="68" width="4" height="4" fill="#1E3A5F" />
      <rect x="86" y="68" width="4" height="4" fill="#1E3A5F" />
      <rect x="74" y="74" width="4" height="4" fill="#1E3A5F" />
      <rect x="86" y="74" width="4" height="4" fill="#1E3A5F" />
      <rect x="74" y="80" width="4" height="4" fill="#1E3A5F" />
      <rect x="86" y="80" width="4" height="4" fill="#1E3A5F" />
      {/* Scorecard */}
      <rect x="108" y="16" width="50" height="74" fill="#23476C" />
      <rect x="110" y="18" width="46" height="70" fill="#FFFFFF" />
      <rect x="110" y="18" width="46" height="12" fill="#D5EAFC" />
      <rect x="116" y="22" width="34" height="4" fill="#23476C" />
      {[36, 44, 52, 60, 68, 76].map((y) => (
        <g key={y}>
          <rect x="114" y={y} width="38" height="2" fill="#BFDBFE" />
          <rect x="116" y={y - 5} width="16" height="3" fill="#64748B" />
          <rect x="138" y={y - 5} width="10" height="3" fill={y === 76 ? '#F59E0B' : '#2563EB'} />
        </g>
      ))}
      <rect x="134" y="30" width="2" height="54" fill="#93C5FD" />
    </svg>
  );
}

export function GameBanner({ game, className }: { game: GameType; className?: string }) {
  if (game === 'daifugo') return <DaifugoBanner className={className} />;
  if (game === 'doudizhu') return <DoudizhuBanner className={className} />;
  return <YachtBanner className={className} />;
}

export type PixelIconName =
  | 'home'
  | 'cards'
  | 'swords'
  | 'dice'
  | 'trophy'
  | 'settings'
  | 'chat'
  | 'lock'
  | 'eye'
  | 'crown'
  | 'bomb'
  | 'users'
  | 'volumeOn'
  | 'volumeOff';

const ICON_EMOJI: Record<PixelIconName, string> = {
  home: '🏠',
  cards: '🃏',
  swords: '⚔️',
  dice: '🎲',
  trophy: '🏆',
  settings: '⚙️',
  chat: '💬',
  lock: '🔒',
  eye: '👀',
  crown: '👑',
  bomb: '💣',
  users: '👥',
  volumeOn: '🔊',
  volumeOff: '🔇',
};

function resolveEvenEmojiSize(className: string): string {
  if (/text-\[[0-9]/.test(className) || /\btext-(xs|sm|base|lg|xl|2xl|3xl|4xl|5xl)\b/.test(className)) {
    return '';
  }
  if (className.includes('w-9')) return 'text-[36px]';
  if (className.includes('w-6') || className.includes('w-5')) return 'text-[24px]';
  return 'text-[12px]';
}

export function MonaEmoji({
  symbol,
  className = 'text-[12px]',
  label,
}: {
  symbol: string;
  className?: string;
  label?: string;
}) {
  return (
    <span
      className={`mona-emoji ${className}`}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {symbol}
    </span>
  );
}

export function PixelIcon({
  name,
  className = 'w-4 h-4',
}: {
  name: PixelIconName;
  className?: string;
}) {
  const sizeClass = resolveEvenEmojiSize(className);
  return (
    <span className={`mona-emoji ${sizeClass} ${className}`} aria-hidden="true">
      {ICON_EMOJI[name]}
    </span>
  );
}

export function GameIcon({ game, className }: { game: GameType; className?: string }) {
  if (game === 'daifugo') return <PixelIcon name="cards" className={className} />;
  if (game === 'doudizhu') return <PixelIcon name="swords" className={className} />;
  return <PixelIcon name="dice" className={className} />;
}
