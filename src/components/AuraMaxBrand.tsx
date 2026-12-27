import { useRef, useState } from "react";

const MASCOT_BODY =
  "M59 4C61 19 85 30 85 57C85 77 68 92 48 92C28 92 11 77 11 57C11 39 25 27 39 21C48 17 56 12 59 4Z";

/** The character itself: a warm ember with a face. `live` adds the talking mouth used on calls. */
function MaxMascot({ live = false }: { live?: boolean }) {
  return (
    <>
      <defs>
        <radialGradient id="mx-ember" cx="36%" cy="34%" r="78%">
          <stop offset="0" stopColor="#f8ab7e" />
          <stop offset=".55" stopColor="#e0723f" />
          <stop offset="1" stopColor="#b94c23" />
        </radialGradient>
      </defs>
      <g className={live ? "mx-live-head" : undefined}>
        <path d={MASCOT_BODY} fill="url(#mx-ember)" />
        <ellipse cx="33" cy="41" rx="12" ry="6.5" transform="rotate(-32 33 41)" fill="#fff" opacity=".24" />
        <ellipse cx="29" cy="68" rx="5.5" ry="3.2" fill="#ffd2b3" opacity=".55" />
        <ellipse cx="67" cy="68" rx="5.5" ry="3.2" fill="#ffd2b3" opacity=".55" />
        <g className={live ? "mx-live-eyes" : undefined}>
          <ellipse cx="38" cy="57" rx="4.4" ry="6" fill="#2a1a12" />
          <ellipse cx="58" cy="57" rx="4.4" ry="6" fill="#2a1a12" />
          <circle cx="36.6" cy="54.6" r="1.6" fill="#fff" />
          <circle cx="56.6" cy="54.6" r="1.6" fill="#fff" />
        </g>
        <path
          className={live ? "mx-live-smile" : undefined}
          d="M42.5 68.5q5.500 4.4 11 0"
          fill="none"
          stroke="#2a1a12"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        {live && <ellipse className="mx-live-mouth" cx="48" cy="70.5" rx="5" ry="3.4" fill="#2a1a12" />}
      </g>
    </>
  );
}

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
      <MaxMascot />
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
      <MaxMascot live />
    </svg>
  );
}
