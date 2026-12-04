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
      viewBox="28 18 724 724"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="fishcrawl"
    >
      <rect x="28" y="18" width="724" height="724" rx="140" fill={tile} />
      <path d="M183 290 L278 385 L183 478 Z" fill={fish} />
      <path d="M283 232 H455 Q560 232 580 330 L500 405 L573 425 Q545 527 445 527 H283 Z" fill={fish} />
      <path d="M283 385 L430 385 L430 515 Z" fill={tile} />
      <circle cx="476" cy="313" r="24" fill={tile} />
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
