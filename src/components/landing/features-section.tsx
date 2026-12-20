'use client';

import * as React from 'react';
import { cn } from '~/lib/utils';

// Clear isometric background pattern
function IsometricPattern() {
  const patternId = React.useId();
  return (
    <svg
      className="absolute inset-0 size-full pointer-events-none opacity-80 group-hover:opacity-100 transition-opacity duration-300"
      xmlns="http://www.w3.org/2000/svg"
      width="100%"
      height="100%"
    >
      <defs>
        <pattern
          id={patternId}
          width="48"
          height="27.712"
          patternUnits="userSpaceOnUse"
        >
          {/* Isometric grid lines */}
          <path
            d="M0 13.856 L24 0 L48 13.856 L24 27.712 Z"
            fill="none"
            stroke="#cfcfd4"
            strokeWidth="0.85"
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}

// Visual 1: Versioned codebase wikis (isometric stacked layers with top layer floating)
function VisualVersions() {
  return (
    <div className="relative size-full flex items-center justify-center overflow-hidden">
      <svg
        viewBox="0 0 280 176"
        className="w-[88%] max-w-[330px] h-[88%]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Layer 3 - Bottom V12 */}
        <g opacity="0.35">
          <path
            d="M60 118 L140 76 L220 118 L140 160 Z"
            fill="#ffffff"
            stroke="#18181b"
            strokeWidth="1.25"
          />
          <path d="M60 118 L60 124 L140 166 L220 124 L220 118" stroke="#18181b" strokeWidth="1.25" />
          <path d="M140 160 L140 166" stroke="#18181b" strokeWidth="1.25" />
        </g>
        <text x="232" y="126" className="fill-[#8d8d95] font-mono text-[9px] tracking-wider select-none">
          V12
        </text>

        {/* Layer 2 - Middle V13 */}
        <g opacity="0.6">
          <path
            d="M60 92 L140 50 L220 92 L140 134 Z"
            fill="#ffffff"
            stroke="#18181b"
            strokeWidth="1.25"
          />
          <path d="M60 92 L60 98 L140 140 L220 98 L220 92" stroke="#18181b" strokeWidth="1.25" />
          <path d="M140 134 L140 140" stroke="#18181b" strokeWidth="1.25" />
        </g>
        <text x="232" y="100" className="fill-[#8d8d95] font-mono text-[9px] tracking-wider select-none">
          V13
        </text>

        {/* Layer 1 - Top Live V14 (Blue Highlighted & Floating) */}
        <g className="motion-safe:transition-transform duration-300 motion-safe:group-hover:-translate-y-1">
          <g className="feature-float">
            {/* 3D Slab Thickness */}
            <path
              d="M60 62 L60 70 L140 112 L220 70 L220 62 Z"
              fill="#1827b6"
              stroke="#000000"
              strokeWidth="1.3"
            />
            {/* Top Plane */}
            <path
              d="M60 62 L140 20 L220 62 L140 104 Z"
              fill="#2337ff"
              stroke="#000000"
              strokeWidth="1.3"
            />
            {/* Center crease line */}
            <path d="M140 104 L140 112" stroke="#000000" strokeWidth="1.3" />
            <text x="232" y="68" className="fill-[#0b0b0d] font-mono text-[9px] font-semibold tracking-wider select-none">
              V14 · LIVE
            </text>
            <line x1="222" y1="65" x2="228" y2="65" stroke="#8d8d95" strokeWidth="0.75" strokeDasharray="1 2" />
          </g>
        </g>
      </svg>
    </div>
  );
}

// Visual 2: Traced, line-numbered answers (chain of blocks with highlighted blue block)
function VisualTrace() {
  return (
    <div className="relative size-full flex items-center justify-center overflow-hidden">
      <svg
        viewBox="0 0 280 176"
        className="w-[88%] max-w-[330px] h-[88%]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {Array.from({ length: 6 }, (_, i) => {
          const x = 42 + i * 33;
          const y = 109 - i * 12;
          return (
            <g key={i} transform={`translate(${x} ${y})`}>
              <path d="M-18 0v6L0 16l18-10V0" fill="#e5e5ea" stroke="#18181b" />
              <path d="M-18 0 0-10 18 0 0 10Z" fill="white" stroke="#18181b" />
            </g>
          );
        })}
        <g transform="translate(42 106)">
          <g className="feature-trace">
            <BlueCube />
          </g>
        </g>
      </svg>
    </div>
  );
}

// Visual 3: Agents with spend limits (cube inside dashed bounding cage)
function VisualCage() {
  return (
    <div className="relative size-full flex items-center justify-center overflow-hidden">
      <svg
        viewBox="0 0 280 176"
        className="w-[88%] max-w-[330px] h-[88%]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Dashed outer isometric bounding cube cage */}
        <g stroke="#71717a" strokeWidth="1" strokeDasharray="3 3">
          {/* Top diamond */}
          <path d="M140 22 L200 52 L140 82 L80 52 Z" />
          {/* 3 Vertical pillars */}
          <line x1="80" y1="52" x2="80" y2="112" />
          <line x1="140" y1="82" x2="140" y2="142" />
          <line x1="200" y1="52" x2="200" y2="112" />
          {/* Bottom edges */}
          <path d="M80 112 L140 142 L200 112" />
        </g>

        {/* Limit label at top right */}
        <text x="206" y="46" className="fill-[#8d8d95] font-mono text-[9px] tracking-wider select-none">
          LIMIT · $40
        </text>
        <line x1="200" y1="52" x2="204" y2="48" stroke="#8d8d95" strokeWidth="0.75" />

        {/* Central blue agent cube */}
        <g className="motion-safe:transition-transform duration-300 motion-safe:group-hover:-translate-y-1">
          <g className="feature-cage">
            {/* Top face */}
            <path
              d="M140 56 L168 70 L140 84 L112 70 Z"
              fill="#2337ff"
              stroke="#000000"
              strokeWidth="1.25"
            />
            {/* Left face */}
            <path
              d="M112 70 L140 84 L140 114 L112 100 Z"
              fill="#1827b6"
              stroke="#000000"
              strokeWidth="1.25"
            />
            {/* Right face */}
            <path
              d="M140 84 L168 70 L168 100 L140 114 Z"
              fill="#0d1b94"
              stroke="#000000"
              strokeWidth="1.25"
            />
          </g>
        </g>
      </svg>
    </div>
  );
}

// Visual 4: Approvals in Slack (agent block -> route -> checkmark approval node)
function VisualApproval() {
  return (
    <div className="relative size-full flex items-center justify-center overflow-hidden">
      <svg
        viewBox="0 0 280 176"
        className="w-[88%] max-w-[330px] h-[88%]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Agent Node (left white block) */}
        <g>
          <path
            d="M80 84 L108 70 L136 84 L108 98 Z"
            fill="#ffffff"
            stroke="#18181b"
            strokeWidth="1.25"
          />
          <path
            d="M80 84 V104 L108 118 L136 104 V84"
            fill="#f4f4f5"
            stroke="#18181b"
            strokeWidth="1.25"
          />
          <path d="M108 98 V118" stroke="#18181b" strokeWidth="1.25" />
          <text x="96" y="62" className="fill-[#8d8d95] font-mono text-[9px] tracking-wider select-none">
            AGENT
          </text>
          <line x1="108" y1="66" x2="108" y2="70" stroke="#8d8d95" strokeWidth="0.75" />
        </g>

        {/* Small connector step */}
        <g opacity="0.6">
          <path
            d="M138 106 L146 102 L154 106 L146 110 Z"
            fill="#ffffff"
            stroke="#18181b"
            strokeWidth="1"
          />
        </g>

        {/* Approval target and confirmation */}
        <g>
          {/* Top face */}
          <path
            d="M160 102 L188 88 L216 102 L188 116 Z"
            fill="#2337ff"
            stroke="#000000"
            strokeWidth="1.25"
          />
          {/* Left face */}
          <path
            d="M160 102 V124 L188 138 L216 124 V102"
            fill="#1827b6"
            stroke="#000000"
            strokeWidth="1.25"
          />
          <path d="M188 116 V138" stroke="#000000" strokeWidth="1.25" />
        </g>
        <g className="feature-float">
          <rect
            x="172"
            y="58"
            width="18"
            height="18"
            rx="3"
            fill="#ffffff"
            stroke="#18181b"
            strokeWidth="1.2"
          />
          <path
            d="M176 67 L179 70 L186 63"
            stroke="#2337ff"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text x="195" y="71" className="fill-[#47474e] font-mono text-[9px] font-medium tracking-wider select-none">
            APPROVED
          </text>
        </g>
      </svg>
    </div>
  );
}

// One small cube works as both a trace marker and a region marker.
function BlueCube() {
  return (
    <g stroke="#151536" strokeWidth="1" strokeLinejoin="round">
      <path d="M-10-7 0-13 10-7 0-1Z" fill="#4757ff" />
      <path d="M-10-7 0-1V7l-10-6Z" fill="#2337ff" />
      <path d="M0-1 10-7v8L0 7Z" fill="#1827b6" />
    </g>
  );
}

function VisualReplay() {
  return (
    <svg viewBox="0 0 280 176" className="relative w-[88%] max-w-[330px] h-[88%]" fill="none">
      {[
        { x: 72, label: 'DRAFT', className: 'feature-draft' },
        { x: 192, label: 'PUBLISHED', className: 'feature-published' },
      ].map(({ x, label, className }) => (
        <g key={label} transform={`translate(${x} 71)`}>
          <path d="M-32 13 0-5 32 13 0 31Z" fill="#ececf0" stroke="#a1a1aa" />
          <g className={className}>
            <path d="M-28 0v8L0 24 28 8V0" fill="#e1e1e8" stroke="#18181b" />
            <path d="M-28 0 0-16 28 0 0 16Z" fill="white" stroke="#18181b" />
            <path d="M-9 0-3 4 10-4" stroke="#2337ff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <text y="56" textAnchor="middle" className="fill-[#47474e] font-mono text-[9px] tracking-wider">
            {label}
          </text>
        </g>
      ))}
      <path d="M118 71h30m-6-5 6 5-6 5" stroke="#71717a" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function VisualRegions() {
  const tiles = Array.from({ length: 16 }, (_, i) => ({
    x: 140 + (i % 4 - Math.floor(i / 4)) * 19,
    y: 48 + (i % 4 + Math.floor(i / 4)) * 11,
  }));

  return (
    <svg viewBox="0 0 280 176" className="relative w-[88%] max-w-[330px] h-[88%]" fill="none">
      {tiles.map(({ x, y }, i) => (
        <g key={i} transform={`translate(${x} ${y})`} stroke="#52525b" strokeWidth=".85">
          <path d="M-17 0v3L0 13 17 3V0" fill="#dedee5" />
          <path d="M-17 0 0-10 17 0 0 10Z" fill="white" />
        </g>
      ))}
      {[4, 3, 14].map((index, i) => {
        const tile = tiles[index]!;
        return (
          <g key={index} transform={`translate(${tile.x} ${tile.y - 7})`}>
            <g className={`feature-region feature-region-${i}`}>
              <BlueCube />
            </g>
          </g>
        );
      })}
    </svg>
  );
}

export type FeatureVariant =
  | 'versions'
  | 'trace'
  | 'cage'
  | 'approval'
  | 'replay'
  | 'regions';

export function FeatureVisual({ variant }: { variant: FeatureVariant }) {
  const visual = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const element = visual.current;
    if (!element || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry) element.dataset.visible = String(entry.isIntersecting && entry.intersectionRatio >= 0.25);
    }, { threshold: 0.25 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={visual} aria-hidden="true" className="feature-visual relative w-full h-[208px] lg:h-[228px] bg-[#f8f8f9] overflow-hidden flex items-center justify-center border-b border-[#d4d4d8]">
      <IsometricPattern />
      {variant === 'versions' && <VisualVersions />}
      {variant === 'trace' && <VisualTrace />}
      {variant === 'cage' && <VisualCage />}
      {variant === 'approval' && <VisualApproval />}
      {variant === 'replay' && <VisualReplay />}
      {variant === 'regions' && <VisualRegions />}
    </div>
  );
}

interface FeatureItem {
  variant: FeatureVariant;
  title: string;
  body: string;
}

const FEATURES: FeatureItem[] = [
  {
    variant: 'versions',
    title: 'Versioned codebase wikis',
    body: 'Every indexed wiki tracks commit history. Diff two versions, inspect documentation updates per file, and roll back instantly.',
  },
  {
    variant: 'trace',
    title: 'Traced, line-numbered answers',
    body: 'Ask questions across entire repositories. Every generated answer maps directly to concrete files, functions, and line ranges.',
  },
  {
    variant: 'cage',
    title: 'Agents with spend limits',
    body: 'Keep autonomous repository indexing and Q&A inside exact token and cost limits. Automated runs pause before exceeding budget.',
  },
  {
    variant: 'approval',
    title: 'Approvals before merging',
    body: 'Route generated pull request wikis and architectural summaries to team maintainers for review before publishing to production.',
  },
  {
    variant: 'replay',
    title: 'Replay before you publish',
    body: 'Benchmark generated wiki pages against previous commits and pull requests to ensure explanations remain accurate over time.',
  },
  {
    variant: 'regions',
    title: 'Your codebase stays secure',
    body: 'Index private and public repositories with dedicated regional isolation. Your source code and vector embeddings stay strictly protected.',
  },
];

export function FeaturesSection() {
  return (
    <section
      id="features"
      className="w-full max-w-[1440px] mx-auto px-6 sm:px-[64px] flex flex-col"
    >
      <div className="relative border-x border-[#d4d4d8] px-6 sm:px-[64px] pt-16 pb-20">
        
        {/* Section Header: 2-column layout (Left ~50% / Right ~50%) */}
        <div className="flex flex-col md:flex-row items-start justify-between gap-8 pb-[100px]">
          {/* Left Column: Blue cube icon + FEATURES label */}
          <div className="flex items-center gap-2 pt-2 md:w-1/2">
            {/* Small blue isometric cube icon */}
            <svg
              width="14"
              height="16"
              viewBox="0 0 14 16"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="shrink-0"
              aria-hidden="true"
            >
              <path d="M7 1 L13 4.5 L7 8 L1 4.5 Z" fill="#2337ff" stroke="#000000" strokeWidth="0.8" />
              <path d="M1 4.5 V11.5 L7 15 V8 Z" fill="#1827b6" stroke="#000000" strokeWidth="0.8" />
              <path d="M13 4.5 V11.5 L7 15 V8 Z" fill="#0d1b94" stroke="#000000" strokeWidth="0.8" />
            </svg>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#47474e]">
              FEATURES
            </span>
          </div>

          {/* Right Column: H2 in Fraunces, weight 360 + Subtitle in Inter Tight */}
          <div className="flex flex-col md:w-1/2 max-w-[620px]">
            <h2 className="font-serif text-[42px] sm:text-[54px] lg:text-[66px] font-[360] leading-[1.0] tracking-[-1.98px] text-[#000000]">
              Built for the day something breaks.
            </h2>
            <p className="mt-5 font-sans text-[19px] leading-[1.5] text-[#47474e] max-w-[420px]">
              Automation is easy to start and hard to trust. These are the parts that make RepoSense safe to run across your codebase, your agents, and your team.
            </p>
          </div>
        </div>

        {/* 3x2 Card Grid with clear #d4d4d8 borders */}
        <div className="w-full border border-[#d4d4d8] grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 -space-y-px md:space-y-0">
          {FEATURES.map((item, idx) => {
            const isRightCol = (idx + 1) % 3 === 0;
            const isBottomRow = idx >= 3;

            return (
              <div
                key={item.variant}
                className={cn(
                  'group flex flex-col bg-white transition-colors duration-200',
                  'border-b border-[#d4d4d8] lg:border-b-0',
                  !isBottomRow && 'lg:border-b lg:border-[#d4d4d8]',
                  'md:border-r md:border-[#d4d4d8]',
                  isRightCol && 'lg:border-r-0',
                  idx % 2 === 1 && 'md:border-r-0 lg:border-r lg:border-[#d4d4d8]'
                )}
              >
                {/* Visual Image Area */}
                <FeatureVisual variant={item.variant} />

                <div className="px-6 pt-6 pb-7">
                  <h3 className="font-serif text-[24px] font-[360] leading-[1.18] tracking-[-0.02em] text-[#0b0b0d]">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 font-sans text-[15px] leading-[1.5] text-[#47474e]">
                    {item.body}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
}
