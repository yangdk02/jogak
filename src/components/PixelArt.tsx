import { AvatarId, GameType } from '../types/game';

export function PixelLogo({ className = 'w-7 h-7' }: { className?: string }) {
  return <img src="/jogak-icon.png" className={`${className} [image-rendering:pixelated]`} alt="" />;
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

const AVATAR_BG: Record<AvatarId, string> = {
  cat: 'bg-[#FFF1D6]',
  dog: 'bg-[#FDEBD0]',
  rabbit: 'bg-[#FDE8F0]',
  bear: 'bg-[#EDE0D4]',
  penguin: 'bg-[#DCF1FF]',
  fox: 'bg-[#FFE6D5]',
};

export function PixelAvatar({
  avatar,
  className = 'w-8 h-8',
}: {
  avatar: AvatarId;
  className?: string;
}) {
  const bg = AVATAR_BG[avatar] ?? AVATAR_BG.cat;
  return (
    <span
      className={`${className} ${bg} inline-flex shrink-0 items-center justify-center overflow-hidden border border-[#3B628A] box-border`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className="w-full h-full">
        {avatar === 'cat' && (
          <>
            {/* Ears */}
            <rect x="2" y="2" width="3" height="4" fill="#F4C58F" />
            <rect x="11" y="2" width="3" height="4" fill="#F4C58F" />
            <rect x="3" y="3" width="1" height="2" fill="#F7A8B8" />
            <rect x="12" y="3" width="1" height="2" fill="#F7A8B8" />
            {/* Head */}
            <rect x="3" y="4" width="10" height="9" fill="#FAD8A8" />
            <rect x="2" y="6" width="12" height="6" fill="#FAD8A8" />
            {/* Forehead stripes */}
            <rect x="7" y="4" width="2" height="2" fill="#D99B58" />
            <rect x="5" y="4" width="1" height="1" fill="#D99B58" />
            <rect x="10" y="4" width="1" height="1" fill="#D99B58" />
            {/* Eyes */}
            <rect x="5" y="8" width="1" height="2" fill="#233242" />
            <rect x="10" y="8" width="1" height="2" fill="#233242" />
            {/* Cheeks */}
            <rect x="3" y="9" width="2" height="1" fill="#F7A8B8" />
            <rect x="11" y="9" width="2" height="1" fill="#F7A8B8" />
            {/* Nose & mouth */}
            <rect x="7" y="10" width="2" height="1" fill="#E07A8A" />
            <rect x="6" y="11" width="1" height="1" fill="#8C5A3C" />
            <rect x="9" y="11" width="1" height="1" fill="#8C5A3C" />
            {/* Whiskers */}
            <rect x="1" y="8" width="1" height="1" fill="#8C5A3C" />
            <rect x="1" y="10" width="1" height="1" fill="#8C5A3C" />
            <rect x="14" y="8" width="1" height="1" fill="#8C5A3C" />
            <rect x="14" y="10" width="1" height="1" fill="#8C5A3C" />
          </>
        )}
        {avatar === 'dog' && (
          <>
            {/* Floppy ears */}
            <rect x="1" y="5" width="3" height="6" fill="#C68642" />
            <rect x="12" y="5" width="3" height="6" fill="#C68642" />
            {/* Head */}
            <rect x="3" y="4" width="10" height="9" fill="#F3C178" />
            <rect x="4" y="3" width="8" height="1" fill="#F3C178" />
            {/* Muzzle */}
            <rect x="5" y="9" width="6" height="4" fill="#FFF3DC" />
            {/* Eyes */}
            <rect x="5" y="7" width="1" height="2" fill="#2B1E14" />
            <rect x="10" y="7" width="1" height="2" fill="#2B1E14" />
            {/* Cheeks */}
            <rect x="3" y="9" width="2" height="1" fill="#F4A29E" />
            <rect x="11" y="9" width="2" height="1" fill="#F4A29E" />
            {/* Nose & tongue */}
            <rect x="7" y="9" width="2" height="1" fill="#4A2C1A" />
            <rect x="7" y="11" width="2" height="2" fill="#F27D8D" />
          </>
        )}
        {avatar === 'rabbit' && (
          <>
            {/* Long ears */}
            <rect x="4" y="1" width="2" height="6" fill="#FFFFFF" />
            <rect x="10" y="1" width="2" height="6" fill="#FFFFFF" />
            <rect x="4" y="2" width="1" height="4" fill="#F9B4C8" />
            <rect x="11" y="2" width="1" height="4" fill="#F9B4C8" />
            {/* Head */}
            <rect x="3" y="6" width="10" height="8" fill="#FFFFFF" />
            <rect x="2" y="8" width="12" height="5" fill="#FFFFFF" />
            {/* Soft outline hint */}
            <rect x="4" y="14" width="8" height="1" fill="#D8C3D0" />
            {/* Eyes */}
            <rect x="5" y="9" width="1" height="2" fill="#4A2639" />
            <rect x="10" y="9" width="1" height="2" fill="#4A2639" />
            {/* Cheeks */}
            <rect x="3" y="11" width="2" height="1" fill="#F9A8C2" />
            <rect x="11" y="11" width="2" height="1" fill="#F9A8C2" />
            {/* Nose */}
            <rect x="7" y="11" width="2" height="1" fill="#E66C90" />
            <rect x="7" y="12" width="2" height="1" fill="#B87A8E" />
          </>
        )}
        {avatar === 'bear' && (
          <>
            {/* Round ears */}
            <rect x="2" y="3" width="3" height="3" fill="#8B5A3C" />
            <rect x="11" y="3" width="3" height="3" fill="#8B5A3C" />
            <rect x="3" y="4" width="1" height="1" fill="#D4A373" />
            <rect x="12" y="4" width="1" height="1" fill="#D4A373" />
            {/* Head */}
            <rect x="3" y="4" width="10" height="9" fill="#9C6644" />
            <rect x="2" y="6" width="12" height="6" fill="#9C6644" />
            {/* Muzzle */}
            <rect x="5" y="8" width="6" height="5" fill="#E6CCB2" />
            {/* Eyes */}
            <rect x="5" y="7" width="1" height="1" fill="#23160E" />
            <rect x="10" y="7" width="1" height="1" fill="#23160E" />
            {/* Nose & mouth */}
            <rect x="7" y="9" width="2" height="1" fill="#3D2314" />
            <rect x="7" y="10" width="2" height="1" fill="#6F452C" />
            {/* Cheeks */}
            <rect x="3" y="9" width="1" height="1" fill="#E5989B" />
            <rect x="12" y="9" width="1" height="1" fill="#E5989B" />
          </>
        )}
        {avatar === 'penguin' && (
          <>
            {/* Head */}
            <rect x="3" y="3" width="10" height="11" fill="#46729D" />
            <rect x="2" y="5" width="12" height="8" fill="#46729D" />
            {/* White face patch */}
            <rect x="4" y="6" width="8" height="7" fill="#FFFFFF" />
            <rect x="7" y="6" width="2" height="2" fill="#46729D" />
            {/* Eyes */}
            <rect x="5" y="8" width="1" height="2" fill="#182B3E" />
            <rect x="10" y="8" width="1" height="2" fill="#182B3E" />
            {/* Cheeks */}
            <rect x="3" y="10" width="2" height="1" fill="#F9B4C2" />
            <rect x="11" y="10" width="2" height="1" fill="#F9B4C2" />
            {/* Beak */}
            <rect x="6" y="10" width="4" height="2" fill="#F59E0B" />
            <rect x="7" y="12" width="2" height="1" fill="#D97706" />
          </>
        )}
        {avatar === 'fox' && (
          <>
            {/* Pointy ears */}
            <rect x="2" y="2" width="3" height="4" fill="#E76F51" />
            <rect x="11" y="2" width="3" height="4" fill="#E76F51" />
            <rect x="2" y="2" width="1" height="1" fill="#4A2511" />
            <rect x="13" y="2" width="1" height="1" fill="#4A2511" />
            <rect x="3" y="3" width="1" height="2" fill="#FFF3E6" />
            <rect x="12" y="3" width="1" height="2" fill="#FFF3E6" />
            {/* Head */}
            <rect x="3" y="4" width="10" height="8" fill="#F28444" />
            <rect x="2" y="6" width="12" height="5" fill="#F28444" />
            {/* White cheeks & snout */}
            <rect x="2" y="9" width="4" height="3" fill="#FFF5EA" />
            <rect x="10" y="9" width="4" height="3" fill="#FFF5EA" />
            <rect x="5" y="10" width="6" height="3" fill="#FFF5EA" />
            <rect x="6" y="13" width="4" height="1" fill="#FFF5EA" />
            {/* Eyes */}
            <rect x="5" y="7" width="1" height="2" fill="#1F2937" />
            <rect x="10" y="7" width="1" height="2" fill="#1F2937" />
            {/* Nose */}
            <rect x="7" y="11" width="2" height="1" fill="#2B1B12" />
          </>
        )}
      </svg>
    </span>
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

export function OneCardBanner({ className = 'w-full h-36' }: { className?: string }) {
  return (
    <svg viewBox="0 0 180 104" shapeRendering="crispEdges" className={className} aria-hidden="true">
      {/* Unified sky background */}
      <rect width="180" height="104" fill="#A6D1F6" />
      <rect y="0" width="180" height="24" fill="#94C5F1" />
      <rect y="78" width="180" height="26" fill="#77A9D7" />
      <rect y="78" width="180" height="2" fill="#46729D" />
      {/* Sparkles */}
      <rect x="20" y="18" width="2" height="8" fill="#FEF08A" />
      <rect x="17" y="21" width="8" height="2" fill="#FEF08A" />
      <rect x="156" y="52" width="2" height="8" fill="#FFFFFF" />
      <rect x="153" y="55" width="8" height="2" fill="#FFFFFF" />
      <rect x="64" y="14" width="2" height="6" fill="#FFFFFF" />
      <rect x="62" y="16" width="6" height="2" fill="#FFFFFF" />
      {/* Stacked draw deck (left) */}
      <rect x="26" y="26" width="32" height="44" fill="#294D73" />
      <rect x="28" y="28" width="28" height="40" fill="#DBEAFE" />
      <rect x="30" y="30" width="24" height="36" fill="#2563EB" />
      <rect x="32" y="32" width="32" height="44" fill="#294D73" />
      <rect x="34" y="34" width="28" height="40" fill="#FFFFFF" />
      <rect x="36" y="36" width="24" height="36" fill="#3B82F6" />
      <rect x="44" y="48" width="8" height="2" fill="#DBEAFE" />
      <rect x="42" y="50" width="12" height="6" fill="#DBEAFE" />
      <rect x="44" y="56" width="8" height="2" fill="#DBEAFE" />
      <rect x="46" y="46" width="4" height="14" fill="#DBEAFE" />
      {/* Hero One Card (center, gold-rimmed red 7) */}
      <rect x="74" y="18" width="38" height="54" fill="#294D73" />
      <rect x="76" y="20" width="34" height="50" fill="#FBBF24" />
      <rect x="80" y="24" width="26" height="42" fill="#FFFFFF" />
      <rect x="83" y="27" width="4" height="4" fill="#DC2626" />
      <rect x="99" y="59" width="4" height="4" fill="#DC2626" />
      {/* Pixel 7 */}
      <rect x="85" y="35" width="16" height="4" fill="#DC2626" />
      <rect x="97" y="39" width="4" height="5" fill="#DC2626" />
      <rect x="95" y="44" width="4" height="5" fill="#DC2626" />
      <rect x="93" y="49" width="4" height="5" fill="#DC2626" />
      <rect x="91" y="54" width="4" height="6" fill="#DC2626" />
      <rect x="85" y="35" width="12" height="2" fill="#FCA5A5" />
      {/* "1!" speech bubble (right) */}
      <rect x="118" y="20" width="38" height="28" fill="#23476C" />
      <rect x="120" y="22" width="34" height="24" fill="#FEF08A" />
      <rect x="122" y="46" width="10" height="4" fill="#23476C" />
      <rect x="124" y="46" width="6" height="2" fill="#FEF08A" />
      <rect x="122" y="50" width="6" height="4" fill="#23476C" />
      <rect x="124" y="48" width="2" height="2" fill="#FEF08A" />
      {/* Pixel 1 */}
      <rect x="128" y="28" width="4" height="2" fill="#DC2626" />
      <rect x="130" y="26" width="4" height="14" fill="#DC2626" />
      <rect x="127" y="38" width="10" height="3" fill="#DC2626" />
      {/* Pixel ! */}
      <rect x="142" y="26" width="4" height="10" fill="#DC2626" />
      <rect x="142" y="38" width="4" height="3" fill="#DC2626" />
      {/* 4 Suit badges on shelf */}
      {/* Spade */}
      <rect x="47" y="84" width="14" height="14" fill="#23476C" />
      <rect x="49" y="86" width="10" height="10" fill="#FFFFFF" />
      <rect x="53" y="87" width="2" height="2" fill="#1E293B" />
      <rect x="51" y="89" width="6" height="3" fill="#1E293B" />
      <rect x="53" y="92" width="2" height="2" fill="#1E293B" />
      <rect x="52" y="94" width="4" height="1" fill="#1E293B" />
      {/* Heart */}
      <rect x="71" y="84" width="14" height="14" fill="#23476C" />
      <rect x="73" y="86" width="10" height="10" fill="#FFFFFF" />
      <rect x="74" y="88" width="3" height="2" fill="#DC2626" />
      <rect x="79" y="88" width="3" height="2" fill="#DC2626" />
      <rect x="74" y="90" width="8" height="2" fill="#DC2626" />
      <rect x="75" y="92" width="6" height="1" fill="#DC2626" />
      <rect x="77" y="93" width="2" height="2" fill="#DC2626" />
      {/* Diamond */}
      <rect x="95" y="84" width="14" height="14" fill="#23476C" />
      <rect x="97" y="86" width="10" height="10" fill="#FFFFFF" />
      <rect x="101" y="87" width="2" height="2" fill="#DC2626" />
      <rect x="99" y="89" width="6" height="3" fill="#DC2626" />
      <rect x="101" y="92" width="2" height="2" fill="#DC2626" />
      {/* Club */}
      <rect x="119" y="84" width="14" height="14" fill="#23476C" />
      <rect x="121" y="86" width="10" height="10" fill="#FFFFFF" />
      <rect x="124" y="87" width="4" height="3" fill="#1E293B" />
      <rect x="122" y="89" width="8" height="3" fill="#1E293B" />
      <rect x="125" y="92" width="2" height="2" fill="#1E293B" />
      <rect x="124" y="94" width="4" height="1" fill="#1E293B" />
    </svg>
  );
}

export function EggBoomBanner({ className = 'w-full h-36' }: { className?: string }) {
  return (
    <svg viewBox="0 0 180 104" shapeRendering="crispEdges" className={className} aria-hidden="true">
      {/* Unified sky background */}
      <rect width="180" height="104" fill="#A6D1F6" />
      <rect y="0" width="180" height="24" fill="#94C5F1" />
      <rect y="78" width="180" height="26" fill="#77A9D7" />
      <rect y="78" width="180" height="2" fill="#46729D" />
      {/* Left trump card (Heart A) */}
      <rect x="18" y="24" width="32" height="46" fill="#294D73" />
      <rect x="20" y="26" width="28" height="42" fill="#FFFFFF" />
      <rect x="23" y="29" width="4" height="4" fill="#DC2626" />
      <rect x="41" y="61" width="4" height="4" fill="#DC2626" />
      <rect x="27" y="40" width="5" height="4" fill="#DC2626" />
      <rect x="36" y="40" width="5" height="4" fill="#DC2626" />
      <rect x="26" y="44" width="16" height="4" fill="#DC2626" />
      <rect x="28" y="48" width="12" height="3" fill="#DC2626" />
      <rect x="30" y="51" width="8" height="3" fill="#DC2626" />
      <rect x="32" y="54" width="4" height="2" fill="#DC2626" />
      {/* Right trump card (Gold-trimmed Spade A) */}
      <rect x="130" y="24" width="32" height="46" fill="#294D73" />
      <rect x="132" y="26" width="28" height="42" fill="#FDE68A" />
      <rect x="135" y="29" width="22" height="36" fill="#FFFFFF" />
      <rect x="138" y="32" width="4" height="4" fill="#1E293B" />
      <rect x="150" y="58" width="4" height="4" fill="#1E293B" />
      <rect x="144" y="40" width="4" height="2" fill="#1E293B" />
      <rect x="142" y="42" width="8" height="3" fill="#1E293B" />
      <rect x="139" y="45" width="14" height="5" fill="#1E293B" />
      <rect x="144" y="50" width="4" height="4" fill="#1E293B" />
      <rect x="142" y="54" width="8" height="2" fill="#1E293B" />
      {/* Bold pixel boom starburst (outer red -> mid orange -> inner yellow) */}
      {/* Outer red star spikes */}
      <rect x="86" y="6" width="8" height="10" fill="#DC2626" />
      <rect x="86" y="68" width="8" height="8" fill="#DC2626" />
      <rect x="52" y="38" width="10" height="8" fill="#DC2626" />
      <rect x="118" y="38" width="10" height="8" fill="#DC2626" />
      {/* Diagonal corner spikes */}
      <rect x="58" y="14" width="8" height="8" fill="#DC2626" />
      <rect x="64" y="18" width="8" height="8" fill="#DC2626" />
      <rect x="114" y="14" width="8" height="8" fill="#DC2626" />
      <rect x="108" y="18" width="8" height="8" fill="#DC2626" />
      <rect x="58" y="60" width="8" height="8" fill="#DC2626" />
      <rect x="64" y="56" width="8" height="8" fill="#DC2626" />
      <rect x="114" y="60" width="8" height="8" fill="#DC2626" />
      <rect x="108" y="56" width="8" height="8" fill="#DC2626" />
      {/* Outer red body */}
      <rect x="68" y="16" width="44" height="52" fill="#DC2626" />
      <rect x="60" y="24" width="60" height="36" fill="#DC2626" />
      {/* Mid orange burst */}
      <rect x="86" y="12" width="8" height="60" fill="#F97316" />
      <rect x="58" y="38" width="64" height="8" fill="#F97316" />
      <rect x="64" y="20" width="12" height="10" fill="#F97316" />
      <rect x="104" y="20" width="12" height="10" fill="#F97316" />
      <rect x="64" y="54" width="12" height="10" fill="#F97316" />
      <rect x="104" y="54" width="12" height="10" fill="#F97316" />
      <rect x="70" y="20" width="40" height="44" fill="#F97316" />
      <rect x="64" y="28" width="52" height="28" fill="#F97316" />
      {/* Inner yellow flash */}
      <rect x="88" y="16" width="4" height="52" fill="#FEF08A" />
      <rect x="64" y="40" width="52" height="4" fill="#FEF08A" />
      <rect x="72" y="26" width="36" height="32" fill="#FEF08A" />
      <rect x="68" y="32" width="44" height="20" fill="#FEF08A" />
      {/* Flying sparks / pops */}
      <rect x="52" y="8" width="4" height="4" fill="#FEF08A" />
      <rect x="124" y="8" width="4" height="4" fill="#FEF08A" />
      <rect x="74" y="4" width="4" height="4" fill="#F97316" />
      <rect x="102" y="4" width="4" height="4" fill="#F97316" />
      <rect x="52" y="68" width="4" height="4" fill="#FBBF24" />
      <rect x="124" y="68" width="4" height="4" fill="#FBBF24" />
      <rect x="46" y="28" width="4" height="4" fill="#FFFFFF" />
      <rect x="130" y="28" width="4" height="4" fill="#FFFFFF" />
      <rect x="10" y="12" width="2" height="6" fill="#FEF08A" />
      <rect x="8" y="14" width="6" height="2" fill="#FEF08A" />
      <rect x="168" y="12" width="2" height="6" fill="#FEF08A" />
      <rect x="166" y="14" width="6" height="2" fill="#FEF08A" />
      {/* Smaller intact egg centered in boom burst (28x34) */}
      {/* Outline */}
      <rect x="86" y="26" width="8" height="2" fill="#78350F" />
      <rect x="82" y="28" width="16" height="2" fill="#78350F" />
      <rect x="80" y="30" width="20" height="4" fill="#78350F" />
      <rect x="78" y="34" width="24" height="6" fill="#78350F" />
      <rect x="76" y="40" width="28" height="10" fill="#78350F" />
      <rect x="78" y="50" width="24" height="4" fill="#78350F" />
      <rect x="80" y="54" width="20" height="2" fill="#78350F" />
      <rect x="82" y="56" width="16" height="2" fill="#78350F" />
      <rect x="86" y="58" width="8" height="2" fill="#78350F" />
      {/* Clean cream shell fill */}
      <rect x="86" y="28" width="8" height="2" fill="#FFFDF5" />
      <rect x="82" y="30" width="16" height="4" fill="#FFFDF5" />
      <rect x="80" y="34" width="20" height="6" fill="#FFFDF5" />
      <rect x="78" y="40" width="24" height="10" fill="#FFFDF5" />
      <rect x="80" y="50" width="20" height="4" fill="#FEF3C7" />
      <rect x="82" y="54" width="16" height="2" fill="#FDE68A" />
      <rect x="86" y="56" width="8" height="2" fill="#FDE68A" />
      {/* Subtle shell shading on right & bottom */}
      <rect x="94" y="34" width="6" height="6" fill="#FEF3C7" />
      <rect x="96" y="40" width="6" height="10" fill="#FEF3C7" />
      <rect x="98" y="40" width="4" height="10" fill="#FDE68A" />
      <rect x="94" y="50" width="6" height="4" fill="#FDE68A" />
      {/* Glossy highlight */}
      <rect x="82" y="34" width="4" height="4" fill="#FFFFFF" />
      <rect x="80" y="38" width="2" height="4" fill="#FFFFFF" />
      {/* 2 vs 2 team silhouettes on shelf */}
      <rect x="54" y="84" width="10" height="10" fill="#FBBF24" />
      <rect x="52" y="94" width="14" height="6" fill="#FBBF24" />
      <rect x="70" y="84" width="10" height="10" fill="#FBBF24" />
      <rect x="68" y="94" width="14" height="6" fill="#FBBF24" />
      <rect x="88" y="88" width="4" height="4" fill="#FFFFFF" />
      <rect x="98" y="84" width="10" height="10" fill="#DBEAFE" />
      <rect x="96" y="94" width="14" height="6" fill="#DBEAFE" />
      <rect x="114" y="84" width="10" height="10" fill="#DBEAFE" />
      <rect x="112" y="94" width="14" height="6" fill="#DBEAFE" />
    </svg>
  );
}

export function YutBanner({ className = 'w-full h-36' }: { className?: string }) {
  return (
    <svg viewBox="0 0 180 104" shapeRendering="crispEdges" className={className} aria-hidden="true">
      {/* Unified sky background */}
      <rect width="180" height="104" fill="#A6D1F6" />
      <rect y="0" width="180" height="24" fill="#94C5F1" />
      <rect y="78" width="180" height="26" fill="#77A9D7" />
      <rect y="78" width="180" height="2" fill="#46729D" />
      {/* Sparkles */}
      <rect x="16" y="18" width="2" height="8" fill="#FEF08A" />
      <rect x="13" y="21" width="8" height="2" fill="#FEF08A" />
      <rect x="160" y="16" width="2" height="8" fill="#FFFFFF" />
      <rect x="157" y="19" width="8" height="2" fill="#FFFFFF" />
      {/* Simple square Yut board (left) */}
      <rect x="26" y="16" width="58" height="58" fill="#294D73" />
      <rect x="28" y="18" width="54" height="54" fill="#D9A760" />
      <rect x="30" y="20" width="50" height="50" fill="#FDE68A" />
      {/* Outer square track */}
      <rect x="36" y="26" width="38" height="2" fill="#92400E" />
      <rect x="36" y="62" width="38" height="2" fill="#92400E" />
      <rect x="36" y="26" width="2" height="38" fill="#92400E" />
      <rect x="72" y="26" width="2" height="38" fill="#92400E" />
      {/* Stepped X-diagonal shortcuts */}
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((i) => (
        <g key={i}>
          <rect x={36 + i * 3} y={26 + i * 3} width="2" height="2" fill="#92400E" />
          <rect x={72 - i * 3} y={26 + i * 3} width="2" height="2" fill="#92400E" />
        </g>
      ))}
      {/* Major corner & center nodes */}
      <rect x="34" y="24" width="6" height="6" fill="#78350F" />
      <rect x="35" y="25" width="4" height="4" fill="#FFFFFF" />
      <rect x="70" y="24" width="6" height="6" fill="#78350F" />
      <rect x="71" y="25" width="4" height="4" fill="#FFFFFF" />
      <rect x="34" y="60" width="6" height="6" fill="#78350F" />
      <rect x="35" y="61" width="4" height="4" fill="#FFFFFF" />
      <rect x="70" y="60" width="6" height="6" fill="#78350F" />
      <rect x="71" y="61" width="4" height="4" fill="#FFFFFF" />
      <rect x="52" y="42" width="6" height="6" fill="#78350F" />
      <rect x="53" y="43" width="4" height="4" fill="#FFFFFF" />
      {/* Small edge nodes */}
      {[46, 55, 64].map((p) => (
        <g key={p}>
          <rect x={p - 2} y="25" width="4" height="4" fill="#78350F" />
          <rect x={p - 1} y="26" width="2" height="2" fill="#FFFFFF" />
          <rect x={p - 2} y="61" width="4" height="4" fill="#78350F" />
          <rect x={p - 1} y="62" width="2" height="2" fill="#FFFFFF" />
          <rect x="35" y={p - 12} width="4" height="4" fill="#78350F" />
          <rect x="36" y={p - 11} width="2" height="2" fill="#FFFFFF" />
          <rect x="71" y={p - 12} width="4" height="4" fill="#78350F" />
          <rect x="72" y={p - 11} width="2" height="2" fill="#FFFFFF" />
        </g>
      ))}
      {/* Red & blue pieces on board */}
      <rect x="50" y="40" width="10" height="10" fill="#7F1D1D" />
      <rect x="51" y="41" width="8" height="8" fill="#DC2626" />
      <rect x="52" y="42" width="3" height="3" fill="#FCA5A5" />
      <rect x="68" y="40" width="10" height="10" fill="#1E3A8A" />
      <rect x="69" y="41" width="8" height="8" fill="#2563EB" />
      <rect x="70" y="42" width="3" height="3" fill="#93C5FD" />
      {/* 4 Yut sticks (right) */}
      {/* Stick 1: flat with red X (뒷도) */}
      <rect x="98" y="20" width="12" height="52" fill="#294D73" />
      <rect x="100" y="22" width="8" height="48" fill="#FDE68A" />
      <rect x="100" y="22" width="3" height="48" fill="#FEF9C3" />
      <rect x="102" y="43" width="2" height="2" fill="#DC2626" />
      <rect x="106" y="43" width="2" height="2" fill="#DC2626" />
      <rect x="104" y="45" width="2" height="2" fill="#DC2626" />
      <rect x="102" y="47" width="2" height="2" fill="#DC2626" />
      <rect x="106" y="47" width="2" height="2" fill="#DC2626" />
      {/* Stick 2: bark back */}
      <rect x="114" y="24" width="12" height="52" fill="#294D73" />
      <rect x="116" y="26" width="8" height="48" fill="#B45309" />
      <rect x="116" y="26" width="3" height="48" fill="#D97706" />
      <rect x="119" y="34" width="2" height="6" fill="#78350F" />
      <rect x="119" y="54" width="2" height="6" fill="#78350F" />
      {/* Stick 3: flat face */}
      <rect x="130" y="18" width="12" height="52" fill="#294D73" />
      <rect x="132" y="20" width="8" height="48" fill="#FDE68A" />
      <rect x="132" y="20" width="3" height="48" fill="#FEF9C3" />
      <rect x="135" y="38" width="2" height="8" fill="#D9A760" />
      {/* Stick 4: flat face */}
      <rect x="146" y="22" width="12" height="52" fill="#294D73" />
      <rect x="148" y="24" width="8" height="48" fill="#FDE68A" />
      <rect x="148" y="24" width="3" height="48" fill="#FEF9C3" />
      <rect x="151" y="46" width="2" height="8" fill="#D9A760" />
      {/* 4 racing pieces on shelf */}
      {[56, 74, 96, 114].map((x, idx) => {
        const isRed = idx < 2;
        return (
          <g key={x}>
            <rect x={x} y="85" width="12" height="12" fill={isRed ? '#7F1D1D' : '#1E3A8A'} />
            <rect x={x + 2} y="87" width="8" height="8" fill={isRed ? '#DC2626' : '#2563EB'} />
            <rect x={x + 3} y="88" width="3" height="3" fill={isRed ? '#FCA5A5' : '#93C5FD'} />
          </g>
        );
      })}
    </svg>
  );
}

export function BlindAuctionBanner({ className = 'w-full h-36' }: { className?: string }) {
  return (
    <svg viewBox="0 0 180 104" shapeRendering="crispEdges" className={className} aria-hidden="true">
      {/* Unified sky background */}
      <rect width="180" height="104" fill="#A6D1F6" />
      <rect y="0" width="180" height="24" fill="#94C5F1" />
      <rect y="78" width="180" height="26" fill="#77A9D7" />
      <rect y="78" width="180" height="2" fill="#46729D" />

      {/* Appraiser silhouettes behind shelf */}
      <rect x="26" y="54" width="14" height="12" fill="#3B6994" />
      <rect x="22" y="48" width="22" height="6" fill="#23476C" />
      <rect x="26" y="44" width="14" height="4" fill="#23476C" />
      <rect x="20" y="66" width="26" height="12" fill="#294D73" />

      <rect x="140" y="54" width="14" height="12" fill="#3B6994" />
      <rect x="136" y="48" width="22" height="6" fill="#23476C" />
      <rect x="140" y="44" width="14" height="4" fill="#23476C" />
      <rect x="134" y="66" width="26" height="12" fill="#294D73" />

      {/* Left popped die: Diamond */}
      <rect x="50" y="18" width="28" height="28" fill="#23476C" />
      <rect x="52" y="20" width="24" height="24" fill="#FFFFFF" />
      <rect x="60" y="25" width="8" height="3" fill="#0284C7" />
      <rect x="57" y="28" width="14" height="4" fill="#38BDF8" />
      <rect x="59" y="32" width="10" height="3" fill="#0EA5E9" />
      <rect x="61" y="35" width="6" height="3" fill="#0284C7" />
      <rect x="63" y="38" width="2" height="2" fill="#0369A1" />
      <rect x="60" y="28" width="4" height="2" fill="#E0F2FE" />

      {/* Right popped die: Certificate (Joker) */}
      <rect x="102" y="14" width="28" height="28" fill="#23476C" />
      <rect x="104" y="16" width="24" height="24" fill="#EDE9FE" />
      <rect x="114" y="20" width="4" height="4" fill="#7C3AED" />
      <rect x="109" y="24" width="14" height="4" fill="#8B5CF6" />
      <rect x="111" y="28" width="10" height="4" fill="#7C3AED" />
      <rect x="109" y="32" width="5" height="4" fill="#5B21B6" />
      <rect x="118" y="32" width="5" height="4" fill="#5B21B6" />
      <rect x="114" y="25" width="4" height="4" fill="#FEF08A" />

      {/* Center leather dice cup */}
      <rect x="68" y="42" width="44" height="34" fill="#23476C" />
      <rect x="64" y="38" width="52" height="8" fill="#23476C" />
      <rect x="66" y="40" width="48" height="4" fill="#8B5CF6" />
      <rect x="70" y="44" width="40" height="30" fill="#7C3AED" />
      <rect x="72" y="46" width="6" height="26" fill="#A78BFA" />
      <rect x="70" y="56" width="40" height="6" fill="#F59E0B" />
      <rect x="86" y="55" width="8" height="8" fill="#FEF08A" />
      <rect x="88" y="57" width="4" height="4" fill="#B45309" />

      {/* Magnifying glass overlapping right side */}
      <rect x="92" y="38" width="28" height="28" fill="#23476C" />
      <rect x="96" y="42" width="20" height="20" fill="#E0F2FE" />
      <rect x="98" y="44" width="6" height="4" fill="#FFFFFF" />
      <rect x="98" y="48" width="3" height="4" fill="#FFFFFF" />
      <rect x="114" y="62" width="8" height="8" fill="#23476C" />
      <rect x="118" y="66" width="10" height="10" fill="#23476C" />
      <rect x="116" y="64" width="4" height="4" fill="#D97706" />
      <rect x="120" y="68" width="6" height="6" fill="#F59E0B" />

      {/* Sparkles */}
      <rect x="44" y="14" width="3" height="3" fill="#FEF08A" />
      <rect x="136" y="16" width="3" height="3" fill="#FFFFFF" />
      <rect x="89" y="10" width="2" height="6" fill="#FEF08A" />
      <rect x="87" y="12" width="6" height="2" fill="#FEF08A" />

      {/* Foreground shelf edge */}
      <rect x="0" y="80" width="180" height="4" fill="#294D73" />
      <rect x="0" y="84" width="180" height="4" fill="#46729D" />
    </svg>
  );
}

export function GameBanner({ game, className }: { game: GameType; className?: string }) {
  if (game === 'blindauction') return <BlindAuctionBanner className={className} />;
  if (game === 'eggboom') return <EggBoomBanner className={className} />;
  if (game === 'onecard') return <OneCardBanner className={className} />;
  if (game === 'yut') return <YutBanner className={className} />;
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
  | 'volumeOff'
  | 'onecard';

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
  onecard: '🎴',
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
  if (game === 'blindauction') return <PixelIcon name="dice" className={className} />;
  if (game === 'eggboom') return <PixelIcon name="cards" className={className} />;
  if (game === 'yut') return <span aria-hidden="true" className={`inline-flex items-center justify-center gap-[10%] ${className ?? ''}`}>
    <span className="h-[75%] w-1/4 rotate-[-18deg] border border-[#70472d] bg-[#f3d18a]" />
    <span className="h-[75%] w-1/4 rotate-[-18deg] border border-[#70472d] bg-[#b38256]" />
  </span>;
  if (game === 'daifugo') return <PixelIcon name="cards" className={className} />;
  if (game === 'doudizhu') return <PixelIcon name="swords" className={className} />;
  if (game === 'onecard') return <PixelIcon name="onecard" className={className} />;
  return <PixelIcon name="dice" className={className} />;
}
