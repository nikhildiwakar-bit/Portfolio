import type { CSSProperties } from 'react'

export type FruitKind = 'orange' | 'strawberry' | 'melon' | 'mango' | 'lime' | 'drop' | 'glass'

/** Lightweight illustrated fruit (SVG) used for decoration and as photo fallbacks. */
export function FruitArt({ kind, size = 80, className = '', style }: { kind: FruitKind; size?: number; className?: string; style?: CSSProperties }) {
  const p = { width: size, height: size, viewBox: '0 0 100 100', className, style, 'aria-hidden': true as const, focusable: false as const }
  switch (kind) {
    case 'orange':
      return (
        <svg {...p}>
          <circle cx="50" cy="50" r="44" fill="#FF8A1F" />
          <circle cx="50" cy="50" r="38" fill="#FFB347" />
          {Array.from({ length: 8 }, (_, i) => (
            <path key={i} d="M50 50 L50 16 A34 34 0 0 1 74 26 Z" fill="#FFD27A" transform={`rotate(${i * 45} 50 50)`} opacity=".85" />
          ))}
          <circle cx="50" cy="50" r="5" fill="#FFF3D6" />
        </svg>
      )
    case 'strawberry':
      return (
        <svg {...p}>
          <path d="M50 92C22 76 14 50 22 36c8-12 22-8 28-4 6-4 20-8 28 4 8 14 0 40-28 56z" fill="#FF3D5A" />
          {[[38, 48], [58, 46], [48, 62], [34, 64], [62, 62], [48, 78], [46, 40]].map(([x, y], i) => (
            <ellipse key={i} cx={x} cy={y} rx="2" ry="3" fill="#FFE28A" />
          ))}
          <path d="M50 30 38 16l12 6 12-6z M50 30 28 24l18 4z M50 30l22-6-18 4z" fill="#3FAE2A" />
        </svg>
      )
    case 'melon':
      return (
        <svg {...p}>
          <path d="M6 44a44 44 0 0 0 88 0z" fill="#2F9E44" />
          <path d="M12 44a38 38 0 0 0 76 0z" fill="#E9F7B8" />
          <path d="M17 44a33 33 0 0 0 66 0z" fill="#FF3D5A" />
          {[[34, 56], [50, 64], [66, 56], [42, 50], [58, 50]].map(([x, y], i) => (
            <ellipse key={i} cx={x} cy={y} rx="2.2" ry="3.6" fill="#1b1b1b" />
          ))}
        </svg>
      )
    case 'mango':
      return (
        <svg {...p}>
          <defs>
            <linearGradient id="mg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#FFD23D" />
              <stop offset=".6" stopColor="#FFA61C" />
              <stop offset="1" stopColor="#FF5A2B" />
            </linearGradient>
          </defs>
          <path d="M52 10c26 4 40 30 34 54-5 20-26 30-44 22C22 77 12 54 22 34 28 22 38 8 52 10z" fill="url(#mg)" />
          <path d="M52 10c-3-6 2-8 10-6-2 5-6 7-10 6z" fill="#3FAE2A" />
        </svg>
      )
    case 'lime':
      return (
        <svg {...p}>
          <circle cx="50" cy="50" r="44" fill="#3D9A1A" />
          <circle cx="50" cy="50" r="38" fill="#E9F7B8" />
          {Array.from({ length: 8 }, (_, i) => (
            <path key={i} d="M50 50 L50 16 A34 34 0 0 1 74 26 Z" fill="#B8E04A" transform={`rotate(${i * 45} 50 50)`} />
          ))}
        </svg>
      )
    case 'drop':
      return (
        <svg {...p}>
          <path d="M50 8C34 32 24 46 24 62a26 26 0 0 0 52 0C76 46 66 32 50 8z" fill="#FF8A1F" />
          <ellipse cx="40" cy="60" rx="5" ry="9" fill="#fff" opacity=".45" />
        </svg>
      )
    case 'glass':
    default:
      return (
        <svg {...p} viewBox="0 0 100 130">
          <defs>
            <linearGradient id="lq" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#FF3D5A" />
              <stop offset=".5" stopColor="#FF7A1A" />
              <stop offset="1" stopColor="#FFC83D" />
            </linearGradient>
          </defs>
          <path d="M82 6 66 80" stroke="#9BDB3A" strokeWidth="5" strokeLinecap="round" />
          <path d="M18 24h64l-7 92a6 6 0 0 1-6 5H31a6 6 0 0 1-6-5z" fill="url(#lq)" />
          <path d="M18 24h64l-7 92a6 6 0 0 1-6 5H31a6 6 0 0 1-6-5z" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="3" />
          <path d="M28 34l5 74" stroke="#fff" strokeOpacity=".5" strokeWidth="4" strokeLinecap="round" />
        </svg>
      )
  }
}
