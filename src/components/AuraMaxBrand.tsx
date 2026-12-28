import { useRef, useState } from "react";
import maxBody from "@/assets/max-body.webp.asset.json";
import maxHead from "@/assets/max-head.webp.asset.json";

/** Below this width only the face is shown: the whole figure would be too small to read. */
const FULL_FIGURE_FROM = 90;

/** MAX's character. Small spots show its face, larger ones the whole figure, so it always fits its place. */
export function AuraMaxBrand({ size = 40, className = "" }: { size?: number; className?: string }) {
  const full = size >= FULL_FIGURE_FROM;
  return (
    <img
      src={(full ? maxBody : maxHead).url}
      alt="MAX by Neuron"
      width={size}
      height={size}
      draggable={false}
      decoding="async"
      className={`mx-brand shrink-0 ${className}`}
      style={{ width: size, height: size, objectFit: "contain" }}
    />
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

/** The agent on a call: it floats while it listens, leans in while it hears you, and moves with its own voice. */
export function MaxLiveAvatar({ size = 112, state = "listening" }: { size?: number; state?: string }) {
  return (
    <span className={`mx-live mx-live-${state}`} style={{ width: size, height: size }}>
      <AuraMaxBrand size={size} />
    </span>
  );
}
