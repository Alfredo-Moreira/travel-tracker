"use client";

import { useEffect, useRef } from "react";

/**
 * A looping scene: a plane crossing the night sky, a train along the hills, a car on the road and a
 * ferry on the sea. Pure SVG + SMIL (runs in every browser, no JS needed); paused for reduced motion.
 */
export function TransportParade() {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => (mq.matches ? ref.current?.pauseAnimations() : ref.current?.unpauseAnimations());
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  return (
    <svg
      ref={ref}
      viewBox="0 0 400 230"
      role="img"
      aria-label="A plane, a train, a car and a ferry on the move"
      className="block h-auto w-full"
    >
      <defs>
        <linearGradient id="tp-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a1430" />
          <stop offset="1" stopColor="#1c3a72" />
        </linearGradient>
        <linearGradient id="tp-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#13497a" />
          <stop offset="1" stopColor="#0a2340" />
        </linearGradient>
        <linearGradient id="tp-fuselage" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#c9d1e2" />
        </linearGradient>
        <linearGradient id="tp-car" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff6b74" />
          <stop offset="1" stopColor="#c0202c" />
        </linearGradient>
        <path id="tp-flight" d="M -70 92 C 60 18, 250 6, 470 60" />
        <g id="tp-wheel">
          <circle r="5" fill="#141a2b" />
          <circle r="2.2" fill="#9aa5bd" />
          <rect x="-0.6" y="-4.4" width="1.2" height="8.8" fill="#5b6681" />
        </g>
      </defs>

      {/* sky + stars */}
      <rect width="400" height="230" fill="url(#tp-sky)" />
      {[[30, 20], [90, 44], [150, 14], [220, 36], [300, 18], [360, 48], [260, 64], [60, 70], [330, 80]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 1.3 : 0.8} fill="#fff" opacity={0.7}>
          <animate attributeName="opacity" values="0.2;0.9;0.2" dur={`${2.5 + (i % 4)}s`} repeatCount="indefinite" begin={`${i * 0.3}s`} />
        </circle>
      ))}

      {/* clouds */}
      <g opacity="0.16" fill="#fff">
        <g>
          <ellipse cx="80" cy="58" rx="26" ry="7" />
          <ellipse cx="95" cy="53" rx="14" ry="7" />
          <ellipse cx="290" cy="34" rx="30" ry="7" />
          <ellipse cx="305" cy="29" rx="15" ry="7" />
          <animateTransform attributeName="transform" type="translate" values="0 0; -60 0; 0 0" dur="30s" repeatCount="indefinite" />
        </g>
      </g>

      {/* flight path + plane */}
      <use href="#tp-flight" fill="none" stroke="#ffc74d" strokeOpacity="0.45" strokeWidth="1.4" strokeDasharray="2 6" />
      <g>
        <animateMotion dur="7s" repeatCount="indefinite" rotate="auto" keyPoints="0;1" keyTimes="0;1" calcMode="linear">
          <mpath href="#tp-flight" />
        </animateMotion>
        {/* contrail */}
        <path d="M -30 -1 L -110 -3" stroke="#fff" strokeOpacity="0.35" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M -28 1 L -80 1" stroke="#fff" strokeOpacity="0.5" strokeWidth="1.2" strokeLinecap="round" />
        {/* plane, side view, nose → +x */}
        <path d="M -27 -6 L -33 -19 L -26 -19 L -17 -5 Z" fill="#ffc74d" />
        <path d="M -28 -5 L 20 -5 Q 30 -5 30 0 Q 30 4 20 4 L -28 4 Q -32 2 -28 -5 Z" fill="url(#tp-fuselage)" />
        <path d="M -4 2 L -15 11 L -8 11 L 7 3 Z" fill="#aeb9cf" />
        <ellipse cx="0" cy="6.5" rx="5" ry="2.2" fill="#8792ab" />
        {Array.from({ length: 8 }, (_, i) => (
          <circle key={i} cx={-18 + i * 4.5} cy={-1.5} r="0.9" fill="#3a4a6e" />
        ))}
        <path d="M 22 -3.5 Q 27 -3.5 28.5 -1 L 22 -1 Z" fill="#24304d" />
      </g>

      {/* hills */}
      <path d="M 0 150 L 40 118 L 75 138 L 120 104 L 170 140 L 215 112 L 262 142 L 310 108 L 355 136 L 400 116 L 400 160 L 0 160 Z" fill="#14264a" />
      <path d="M 0 160 L 30 140 L 70 152 L 110 132 L 160 154 L 205 136 L 250 156 L 300 134 L 350 152 L 400 140 L 400 170 L 0 170 Z" fill="#1a3159" />

      {/* rails */}
      <rect x="0" y="160" width="400" height="2" fill="#566489" />
      <g stroke="#3a4766" strokeWidth="1.5">
        {Array.from({ length: 41 }, (_, i) => (
          <line key={i} x1={i * 10} y1="160" x2={i * 10 - 3} y2="164" />
        ))}
      </g>
      {/* train: right → left */}
      <g>
        <animateTransform attributeName="transform" type="translate" values="470 0; -190 0" dur="9s" repeatCount="indefinite" />
        <g transform="translate(0 0) scale(-1 1)">
          {[0, 1, 2].map((k) => (
            <g key={k} transform={`translate(${-k * 52} 0)`}>
              {k === 0 ? (
                <path d="M -24 158 L -24 140 L 12 140 Q 25 141 26 158 Z" fill="#f4f1ff" />
              ) : (
                <rect x="-24" y="140" width="48" height="18" rx="3" fill="#ece8fb" />
              )}
              <rect x="-24" y="150" width={k === 0 ? 48 : 48} height="2.4" fill="#b49cff" />
              {Array.from({ length: k === 0 ? 3 : 5 }, (_, i) => (
                <rect key={i} x={-20 + i * 9} y="143.5" width="6" height="5" rx="1" fill="#2a3358" />
              ))}
              {k === 0 && <path d="M 13 143 Q 21 143.5 23 150 L 13 150 Z" fill="#1b2238" />}
              <circle cx="-15" cy="159" r="2.2" fill="#141a2b" />
              <circle cx="15" cy="159" r="2.2" fill="#141a2b" />
            </g>
          ))}
        </g>
      </g>

      {/* road */}
      <rect x="0" y="172" width="400" height="16" fill="#1c2236" />
      <line x1="0" y1="180" x2="400" y2="180" stroke="#59ebff" strokeOpacity="0.5" strokeWidth="1.2" strokeDasharray="10 9">
        <animate attributeName="stroke-dashoffset" values="0;-38" dur="0.8s" repeatCount="indefinite" />
      </line>
      {/* car: left → right */}
      <g>
        <animateTransform attributeName="transform" type="translate" values="-60 0; 460 0" dur="5.5s" repeatCount="indefinite" />
        <path d="M 30 176 L 60 176" stroke="#fff6c8" strokeOpacity="0.5" strokeWidth="5" strokeLinecap="round" />
        <path d="M -22 182 L -22 174 Q -20 170 -14 169 L -8 162 Q -5 160 0 160 L 10 160 Q 14 160 17 164 L 21 169 Q 27 170 28 174 L 28 182 Z" fill="url(#tp-car)" />
        <path d="M -6 163 Q -4 162 0 162 L 4 162 L 4 168.5 L -11 168.5 Z" fill="#9ed8ff" opacity="0.85" />
        <path d="M 6 162 L 10 162 Q 13 162 15 165 L 17.5 168.5 L 6 168.5 Z" fill="#9ed8ff" opacity="0.85" />
        <rect x="25" y="172" width="3" height="2.5" rx="1" fill="#fff6c8" />
        <rect x="-22" y="172" width="2" height="2.5" fill="#ff2a3a" />
        <g transform="translate(-11 182)">
          <use href="#tp-wheel" />
          <animateTransform attributeName="transform" type="rotate" values="0;360" dur="0.5s" repeatCount="indefinite" additive="sum" />
        </g>
        <g transform="translate(17 182)">
          <use href="#tp-wheel" />
          <animateTransform attributeName="transform" type="rotate" values="0;360" dur="0.5s" repeatCount="indefinite" additive="sum" />
        </g>
      </g>

      {/* sea */}
      <rect x="0" y="192" width="400" height="38" fill="url(#tp-sea)" />
      {/* ferry: right → left, bobbing */}
      <g>
        <animateTransform attributeName="transform" type="translate" values="440 0; -100 0" dur="16s" repeatCount="indefinite" />
        <g>
          <animateTransform attributeName="transform" type="translate" values="0 0; 0 1.6; 0 0" dur="2.2s" repeatCount="indefinite" />
          <path d="M -26 200 L 30 200 L 22 207 L -20 207 Z" fill="#ffffff" stroke="#1d3b5a" strokeWidth="1" />
          <rect x="-16" y="192" width="30" height="8" rx="1.5" fill="#e6edf6" />
          {Array.from({ length: 5 }, (_, i) => (
            <rect key={i} x={-13 + i * 5.5} y="194.5" width="3" height="2.5" fill="#2a3a5c" />
          ))}
          <rect x="-6" y="185" width="7" height="7" rx="1" fill="#3ddc97" />
          <rect x="-6" y="187" width="7" height="1.5" fill="#14243b" />
          {/* wake */}
          <path d="M 30 205 Q 45 203 62 207" stroke="#fff" strokeOpacity="0.5" strokeWidth="1.3" fill="none" />
        </g>
      </g>
      <g fill="none" stroke="#fff" strokeOpacity="0.18" strokeWidth="1.2">
        <path d="M -40 212 q 10 -4 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0">
          <animateTransform attributeName="transform" type="translate" values="0 0; 40 0" dur="3s" repeatCount="indefinite" />
        </path>
        <path d="M -40 222 q 10 -3 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0 t 20 0">
          <animateTransform attributeName="transform" type="translate" values="40 0; 0 0" dur="4s" repeatCount="indefinite" />
        </path>
      </g>
    </svg>
  );
}
