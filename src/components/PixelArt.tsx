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

function OneCardBanner({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 100"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      <rect width="200" height="100" fill="#1E5B58" />
      <rect x="0" y="76" width="200" height="24" fill="#133D3B" />
      <rect x="10" y="10" width="180" height="80" fill="none" stroke="#8CE0DA" strokeWidth="2" strokeDasharray="4 4" opacity="0.45" />
      {/* Card stack */}
      <g transform="translate(34,20)">
        <rect x="0" y="0" width="38" height="54" fill="#FFFFFF" stroke="#182B40" strokeWidth="3" />
        <rect x="6" y="6" width="8" height="8" fill="#182B40" />
        <rect x="15" y="22" width="8" height="10" fill="#182B40" />
        <rect x="11" y="26" width="16" height="6" fill="#182B40" />
      </g>
      {/* Red 7 card */}
      <g transform="translate(76,14)">
        <rect x="0" y="0" width="42" height="60" fill="#FFFDF7" stroke="#D97706" strokeWidth="3" />
        <rect x="6" y="6" width="12" height="4" fill="#C92A2A" />
        <rect x="14" y="10" width="4" height="10" fill="#C92A2A" />
        <rect x="16" y="26" width="10" height="10" fill="#C92A2A" />
        <rect x="19" y="22" width="4" height="18" fill="#C92A2A" />
      </g>
      {/* Joker attack card */}
      <g transform="translate(124,22)">
        <rect x="0" y="0" width="40" height="54" fill="#FEF2F2" stroke="#B91C1C" strokeWidth="3" />
        <rect x="8" y="10" width="8" height="8" fill="#7C3AED" />
        <rect x="24" y="10" width="8" height="8" fill="#DC2626" />
        <rect x="10" y="20" width="20" height="14" fill="#FDE68A" />
        <rect x="13" y="24" width="4" height="4" fill="#182B40" />
        <rect x="23" y="24" width="4" height="4" fill="#182B40" />
        <rect x="13" y="30" width="14" height="3" fill="#DC2626" />
        <rect x="8" y="38" width="24" height="6" fill="#7C3AED" />
      </g>
    </svg>
  );
}

export function GameBanner({ game, className }: { game: GameType; className?: string }) {
  if (game === 'yut') return (
    <div className={`grid place-items-center bg-[#9ec5a4] ${className ?? ''}`} aria-hidden="true">
      <div className="flex h-3/5 w-3/5 items-center justify-center gap-[8%] border-4 border-[#795338] bg-[#fae5b5] shadow-[3px_3px_0_#42694d]">
        {[0, 1, 2, 3].map((i) => <span key={i} className={`h-3/5 w-[7%] rotate-[-18deg] border-2 border-[#68462f] ${i % 2 ? 'bg-[#a8744e]' : 'bg-[#ffe0a0]'}`} />)}
      </div>
    </div>
  );
  if (game === 'daifugo') return <DaifugoBanner className={className} />;
  if (game === 'doudizhu') return <DoudizhuBanner className={className} />;
  if (game === 'onecard') return <OneCardBanner className={className} />;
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
  if (game === 'yut') return <span aria-hidden="true" className={`inline-flex items-center justify-center gap-[10%] ${className ?? ''}`}>
    <span className="h-[75%] w-1/4 rotate-[-18deg] border border-[#70472d] bg-[#f3d18a]" />
    <span className="h-[75%] w-1/4 rotate-[-18deg] border border-[#70472d] bg-[#b38256]" />
  </span>;
  if (game === 'daifugo') return <PixelIcon name="cards" className={className} />;
  if (game === 'doudizhu') return <PixelIcon name="swords" className={className} />;
  if (game === 'onecard') return <PixelIcon name="onecard" className={className} />;
  return <PixelIcon name="dice" className={className} />;
}
