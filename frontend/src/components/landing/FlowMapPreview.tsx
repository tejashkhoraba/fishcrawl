import React from 'react';
import { LogoMark } from '@/components/Logo';

/**
 * Static, illustrative product shot of the fishcrawl flow map.
 * Pure SVG + HTML so it is sharp at any size and costs no image requests.
 */

type Node = { id: string; x: number; y: number; label: string; path: string; variant: 0 | 1 | 2 | 3 };

const W = 168;
const H = 112;

const NODES: Node[] = [
  { id: 'home', x: 40, y: 196, label: 'Home', path: '/', variant: 0 },
  { id: 'features', x: 300, y: 40, label: 'Features', path: '/features', variant: 1 },
  { id: 'pricing', x: 300, y: 196, label: 'Pricing', path: '/pricing', variant: 2 },
  { id: 'login', x: 300, y: 352, label: 'Log in', path: '/login', variant: 3 },
  { id: 'docs', x: 560, y: 40, label: 'Docs', path: '/docs', variant: 1 },
  { id: 'checkout', x: 560, y: 196, label: 'Checkout', path: '/checkout', variant: 3 },
  { id: 'signup', x: 560, y: 352, label: 'Sign up', path: '/signup', variant: 3 },
  { id: 'success', x: 820, y: 196, label: 'Welcome', path: '/welcome', variant: 0 },
];

const EDGES: [string, string, boolean?][] = [
  ['home', 'features'],
  ['home', 'pricing', true],
  ['home', 'login'],
  ['features', 'docs'],
  ['pricing', 'checkout', true],
  ['login', 'signup'],
  ['pricing', 'signup'],
  ['checkout', 'success', true],
];

const byId = Object.fromEntries(NODES.map((n) => [n.id, n]));

function edgePath(a: Node, b: Node) {
  const x1 = a.x + W;
  const y1 = a.y + H / 2;
  const x2 = b.x;
  const y2 = b.y + H / 2;
  const dx = (x2 - x1) * 0.5;
  return `M${x1} ${y1} C${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
}

function Skeleton({ n }: { n: Node }) {
  const x = n.x + 10;
  const y = n.y + 28;
  const w = W - 20;
  const bar = '#E4E4E7';
  const soft = '#F4F4F5';
  switch (n.variant) {
    case 0: // hero
      return (
        <g>
          <rect x={x + w * 0.2} y={y + 6} width={w * 0.6} height={7} rx={3.5} fill={bar} />
          <rect x={x + w * 0.3} y={y + 18} width={w * 0.4} height={5} rx={2.5} fill={soft} />
          <rect x={x + w * 0.36} y={y + 30} width={w * 0.28} height={10} rx={5} fill="#18181B" />
          <rect x={x} y={y + 50} width={w} height={24} rx={4} fill={soft} />
        </g>
      );
    case 1: // grid
      return (
        <g>
          <rect x={x} y={y + 4} width={w * 0.5} height={6} rx={3} fill={bar} />
          {[0, 1, 2].map((i) => (
            <rect key={i} x={x + i * (w / 3 + 1)} y={y + 18} width={w / 3 - 4} height={26} rx={4} fill={soft} />
          ))}
          {[0, 1, 2].map((i) => (
            <rect key={`b${i}`} x={x + i * (w / 3 + 1)} y={y + 50} width={w / 3 - 4} height={24} rx={4} fill={soft} />
          ))}
        </g>
      );
    case 2: // pricing
      return (
        <g>
          <rect x={x + w * 0.3} y={y + 4} width={w * 0.4} height={6} rx={3} fill={bar} />
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <rect
                x={x + i * (w / 3 + 1)}
                y={y + 16}
                width={w / 3 - 4}
                height={58}
                rx={5}
                fill={i === 1 ? '#FFFFFF' : soft}
                stroke={i === 1 ? '#18181B' : 'none'}
              />
              <rect x={x + i * (w / 3 + 1) + 8} y={y + 26} width={20} height={6} rx={3} fill={bar} />
              <rect x={x + i * (w / 3 + 1) + 8} y={y + 60} width={w / 3 - 20} height={7} rx={3.5} fill={i === 1 ? '#18181B' : bar} />
            </g>
          ))}
        </g>
      );
    default: // form
      return (
        <g>
          <rect x={x + w * 0.25} y={y + 2} width={w * 0.5} height={6} rx={3} fill={bar} />
          <rect x={x + w * 0.2} y={y + 18} width={w * 0.6} height={12} rx={4} fill="#FFFFFF" stroke={bar} />
          <rect x={x + w * 0.2} y={y + 36} width={w * 0.6} height={12} rx={4} fill="#FFFFFF" stroke={bar} />
          <rect x={x + w * 0.2} y={y + 56} width={w * 0.6} height={12} rx={6} fill="#18181B" />
        </g>
      );
  }
}

export default function FlowMapPreview() {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_1px_0_rgba(0,0,0,0.04),0_40px_80px_-32px_rgba(0,0,0,0.25)]">
      {/* window chrome */}
      <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50/80 px-4 py-2.5">
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-zinc-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-zinc-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-zinc-300" />
        </div>
        <div className="flex items-center gap-2 rounded-md border border-zinc-200 bg-white px-3 py-1 font-mono text-[11px] text-zinc-500">
          <LogoMark size={12} />
          acme.com
          <span className="text-zinc-300">/</span>
          flow
        </div>
        <div className="hidden items-center gap-1 sm:flex">
          {['Overview', 'Screens', 'Flow', 'Export'].map((t) => (
            <span
              key={t}
              className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                t === 'Flow' ? 'bg-white text-zinc-900 ring-1 ring-zinc-200' : 'text-zinc-400'
              }`}
            >
              {t}
            </span>
          ))}
        </div>
      </div>

      <div className="relative overflow-x-auto">
        <svg viewBox="0 0 1028 504" className="block h-auto w-full min-w-[680px]" role="img" aria-label="A flow map of eight crawled screens connected by navigation links">
          <defs>
            <pattern id="fc-dots" width="16" height="16" patternUnits="userSpaceOnUse">
              <circle cx="1" cy="1" r="1" fill="#E4E4E7" />
            </pattern>
            <filter id="fc-shadow" x="-10%" y="-10%" width="120%" height="140%">
              <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#000" floodOpacity="0.06" />
            </filter>
          </defs>
          <rect width="1028" height="504" fill="url(#fc-dots)" />

          {EDGES.map(([a, b, hot]) => (
            <path
              key={`${a}-${b}`}
              d={edgePath(byId[a], byId[b])}
              fill="none"
              stroke={hot ? '#18181B' : '#D4D4D8'}
              strokeWidth={hot ? 2 : 1.5}
              strokeDasharray={hot ? undefined : '4 4'}
              className={hot ? 'fc-flow-hot' : undefined}
            />
          ))}

          {NODES.map((n) => (
            <g key={n.id} filter="url(#fc-shadow)">
              <rect x={n.x} y={n.y} width={W} height={H} rx={10} fill="#FFFFFF" stroke="#E4E4E7" />
              <line x1={n.x} x2={n.x + W} y1={n.y + 20} y2={n.y + 20} stroke="#F4F4F5" />
              <circle cx={n.x + 10} cy={n.y + 10} r={2.5} fill={n.id === 'home' ? '#18181B' : '#D4D4D8'} />
              <text x={n.x + 18} y={n.y + 13.5} fontSize="9.5" fontWeight={600} fill="#27272A" fontFamily="var(--font-sans)">
                {n.label}
              </text>
              <text x={n.x + W - 10} y={n.y + 13.5} fontSize="8.5" textAnchor="end" fill="#A1A1AA" fontFamily="var(--font-mono)">
                {n.path}
              </text>
              <Skeleton n={n} />
            </g>
          ))}

          {/* travelling crawler dot */}
          <circle r="4" fill="#18181B">
            <animateMotion
              dur="4.5s"
              repeatCount="indefinite"
              path={`${edgePath(byId.home, byId.pricing)} ${edgePath(byId.pricing, byId.checkout).replace('M', 'L')} ${edgePath(byId.checkout, byId.success).replace('M', 'L')}`}
            />
          </circle>
        </svg>

        {/* floating status card */}
        <div className="pointer-events-none absolute bottom-3 right-3 hidden w-56 rounded-xl border border-zinc-200 bg-white/90 p-3 text-[11px] shadow-sm backdrop-blur md:block">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-medium text-zinc-900">Crawl complete</span>
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-600">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> done
            </span>
          </div>
          <div className="mb-2 h-1 overflow-hidden rounded-full bg-zinc-100">
            <div className="h-full w-full rounded-full bg-zinc-900" />
          </div>
          <div className="grid grid-cols-3 gap-2 font-mono text-zinc-500">
            <div>
              <div className="text-sm font-semibold text-zinc-900">8</div>screens
            </div>
            <div>
              <div className="text-sm font-semibold text-zinc-900">3</div>depth
            </div>
            <div>
              <div className="text-sm font-semibold text-zinc-900">8</div>links
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
