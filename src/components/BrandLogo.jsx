'use client';

export function BrandMark({ size = 32, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="finsightMarkBg" x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1e1e24" />
          <stop offset="100%" stopColor="#08080a" />
        </linearGradient>
        <linearGradient id="finsightMarkStroke" x1="11" y1="10" x2="30" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#d4d4d8" />
        </linearGradient>
      </defs>
      <rect
        x="1.5"
        y="1.5"
        width="37"
        height="37"
        rx="10"
        fill="url(#finsightMarkBg)"
        stroke="rgba(255,255,255,0.18)"
        strokeWidth="1.5"
      />
      {/* Architectural F stem + ascending sightline crossbar */}
      <path
        d="M12.5 29V13.5C12.5 11.8431 13.8431 10.5 15.5 10.5H27.5"
        stroke="url(#finsightMarkStroke)"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12.5 20.5H22.5L27.5 15.5"
        stroke="url(#finsightMarkStroke)"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="27.5" cy="15.5" r="2.2" fill="#10b981" />
    </svg>
  );
}

export default function BrandLogo({ size = 'md', showText = true }) {
  const px = size === 'sm' ? 26 : size === 'lg' ? 40 : 30;
  const textCls =
    size === 'lg' ? 'text-xl font-bold' : size === 'sm' ? 'text-sm font-semibold' : 'text-base font-semibold';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <BrandMark size={px} className="shrink-0" />
      {showText && (
        <span className={`${textCls} tracking-tight text-white`}>
          Fin<span className="text-zinc-400 font-medium">Sight</span>
        </span>
      )}
    </span>
  );
}
