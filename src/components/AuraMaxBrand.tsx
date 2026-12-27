import { useRef, useState } from "react";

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

/** Library tab mark: two rounds and two squares, drawn to sit beside the line icons. */
export function MaxLibraryIcon({
  size = 24,
  strokeWidth = 1.8,
}: {
  size?: number | string;
  strokeWidth?: number | string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="7.25" cy="7.25" r="3.75" />
      <rect x="13.25" y="3.5" width="7.5" height="7.5" rx="2" />
      <rect x="3.5" y="13.25" width="7.5" height="7.5" rx="2" />
      <circle cx="16.75" cy="16.75" r="3.75" />
    </svg>
  );
}

/** Feed tab mark: a page with a picture block and lines of text. */
export function MaxFeedIcon({
  size = 24,
  strokeWidth = 1.8,
}: {
  size?: number | string;
  strokeWidth?: number | string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="6.5" y="4" width="14" height="16" rx="2.5" />
      <path d="M6.5 8H5a1.5 1.5 0 0 0-1.5 1.5v8A2.5 2.5 0 0 0 6 20h2" />
      <rect x="10" y="7.5" width="3.5" height="3.5" rx=".6" />
      <path d="M16.5 8.5h.5M10 14.5h7M10 17h4.5" />
    </svg>
  );
}

/** The agent on its profile: tap it and it does one of three short dance moves. */
export function MaxDancer({ size = 96, name = "MAX" }: { size?: number; name?: string }) {
  const [move, setMove] = useState(0);
  const last = useRef(0);
  return (
    <button
      type="button"
      className={`mx-dancer ${move ? `mx-dance-${move}` : ""}`}
      aria-label={`Make ${name} dance`}
      onClick={() => {
        last.current = (last.current % 3) + 1;
        setMove(last.current);
      }}
      onAnimationEnd={() => setMove(0)}
    >
      <AuraMaxBrand size={size} />
    </button>
  );
}

/** The agent on a call: it blinks, looks up while thinking, leans in while listening, and its mouth follows its voice. */
export function MaxLiveAvatar({ size = 112, state = "listening" }: { size?: number; state?: string }) {
  return (
    <svg
      role="img"
      aria-label="MAX on a call"
      viewBox="0 0 96 96"
      width={size}
      height={size}
      className={`mx-live mx-live-${state}`}
      style={{ width: size, height: size }}
    >
      <defs>
        <radialGradient id="mx-live-hood" cx="36%" cy="24%" r="85%">
          <stop offset="0" stopColor="#fffaf2" />
          <stop offset="1" stopColor="#e6d3bd" />
        </radialGradient>
        <radialGradient id="mx-live-face" cx="44%" cy="32%" r="78%">
          <stop offset="0" stopColor="#ffeeda" />
          <stop offset="1" stopColor="#f3c7a0" />
        </radialGradient>
      </defs>
      <g className="mx-live-head">
        <path
          d="M48 5c21 0 36 15 36 37 0 12-2 22-5 32-2 9-9 15-31 15S19 83 17 74c-3-10-5-20-5-32C12 20 27 5 48 5z"
          fill="url(#mx-live-hood)"
        />
        <ellipse cx="48" cy="46" rx="24" ry="22" fill="url(#mx-live-face)" />
        <ellipse cx="34" cy="53" rx="4.5" ry="2.6" fill="#f2a98c" opacity=".55" />
        <ellipse cx="62" cy="53" rx="4.5" ry="2.6" fill="#f2a98c" opacity=".55" />
        <g className="mx-live-eyes" fill="#2a2420">
          <circle cx="39" cy="45" r="3.1" />
          <circle cx="57" cy="45" r="3.1" />
        </g>
        <path className="mx-live-smile" d="M43.5 54.5q4.500 3.6 9 0" fill="none" stroke="#2a2420" strokeWidth="2" strokeLinecap="round" />
        <ellipse className="mx-live-mouth" cx="48" cy="56.5" rx="4.6" ry="3" fill="#2a2420" />
      </g>
    </svg>
  );
}
