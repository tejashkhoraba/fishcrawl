import React from 'react';

type LogoMarkProps = {
  size?: number;
  className?: string;
  /** Tile colour behind the fish. */
  tone?: 'dark' | 'light';
};

/**
 * fishcrawl brand mark: a geometric fish on a rounded tile.
 * Pure SVG so it stays crisp at every size (favicon → hero).
 */
export function LogoMark({ size = 28, className = '', tone = 'dark' }: LogoMarkProps) {
  const tile = tone === 'dark' ? '#0A0A0A' : '#FFFFFF';
  const fish = tone === 'dark' ? '#FFFFFF' : '#0A0A0A';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="fishcrawl"
    >
      <rect width="120" height="120" rx="28" fill={tile} />
      <g transform="translate(9 8)">
        <path d="M14 32 L34 50 L14 68 Z" fill={fish} />
        <path d="M38 28 H60 A24 24 0 0 1 60 76 H38 Z" fill={fish} />
        <path d="M88 40 L72 52 L88 64 Z" fill={tile} />
        <path d="M38 28 L50 40 L38 52 Z" fill={tile} />
        <path d="M42 54 H60 L42 72 Z" fill={tile} />
        <circle cx="67" cy="40" r="4.2" fill={tile} />
      </g>
    </svg>
  );
}

export function Logo({ size = 28, className = '' }: { size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark size={size} />
      <span className="font-semibold tracking-tight text-zinc-950" style={{ fontSize: size * 0.58 }}>
        fishcrawl
      </span>
    </span>
  );
}
