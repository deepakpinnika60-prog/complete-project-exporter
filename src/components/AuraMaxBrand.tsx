/** MAX's own agent avatar, drawn in code so it stays sharp at every size on every MAX surface. */
export function AuraMaxBrand({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      role="img"
      aria-label="MAX by Neuron"
      viewBox="0 0 96 96"
      width={size}
      height={size}
      className={`shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      <defs>
        <radialGradient id="mx-avatar-hood" cx="36%" cy="24%" r="85%">
          <stop offset="0" stopColor="#fffaf2" />
          <stop offset="1" stopColor="#e6d3bd" />
        </radialGradient>
        <radialGradient id="mx-avatar-face" cx="44%" cy="32%" r="78%">
          <stop offset="0" stopColor="#ffeeda" />
          <stop offset="1" stopColor="#f3c7a0" />
        </radialGradient>
      </defs>
      <path
        d="M48 5c21 0 36 15 36 37 0 12-2 22-5 32-2 9-9 15-31 15S19 83 17 74c-3-10-5-20-5-32C12 20 27 5 48 5z"
        fill="url(#mx-avatar-hood)"
      />
      <ellipse cx="48" cy="46" rx="24" ry="22" fill="url(#mx-avatar-face)" />
      <ellipse cx="34" cy="53" rx="4.5" ry="2.6" fill="#f2a98c" opacity=".55" />
      <ellipse cx="62" cy="53" rx="4.5" ry="2.6" fill="#f2a98c" opacity=".55" />
      <circle cx="39" cy="45" r="3.1" fill="#2a2420" />
      <circle cx="57" cy="45" r="3.1" fill="#2a2420" />
      <path d="M43.5 54.5q4.500 3.6 9 0" fill="none" stroke="#2a2420" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
