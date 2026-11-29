import { useId } from 'react'

const BG = {
  espresso: ['#3a2216', '#150b07'],
  cappuccino: ['#5a3a26', '#24140d'],
  latte: ['#6a4429', '#2a170d'],
  cold: ['#3d3a2c', '#14120c'],
  beans: ['#3d271b', '#120a06'],
  hero: ['#4a2e1d', '#0e0806'],
  mocha: ['#4a281a', '#150a06'],
  signature: ['#5a3a1c', '#150b05'],
}

const Bean = ({ x, y, r = 0, s = 1, fill = '#2b1710' }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
    <ellipse rx="26" ry="38" fill={fill} />
    <ellipse rx="26" ry="38" fill="url(#shine)" opacity=".35" />
    <path d="M-4 -36 C 14 -14, -14 12, 4 36" stroke="#0c0604" strokeWidth="5" fill="none" strokeLinecap="round" />
  </g>
)

/**
 * Hand-drawn SVG scene used behind (and as a graceful fallback for) every photo,
 * so a slow or blocked image never leaves an empty box.
 */
export default function CoffeeArt({ variant = 'espresso', className = '' }) {
  const id = useId().replace(/:/g, '')
  const [c1, c2] = BG[variant] || BG.espresso
  const hot = ['espresso', 'cappuccino', 'latte', 'hero', 'mocha', 'signature'].includes(variant)
  const liquid = { espresso: ['#6b3a1c', '#241006'], cappuccino: ['#d8b58c', '#8a5a34'], latte: ['#d9a46a', '#8f5a2c'], hero: ['#d8b58c', '#8a5a34'], mocha: ['#6a3a22', '#2a140a'], signature: ['#e0a550', '#8f5a1c'] }[variant]

  return (
    <svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`bg${id}`} cx="50%" cy="42%" r="75%">
          <stop offset="0" stopColor={c1} />
          <stop offset="1" stopColor={c2} />
        </radialGradient>
        <radialGradient id="shine" cx="35%" cy="25%" r="70%">
          <stop offset="0" stopColor="#fff" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        {liquid && (
          <radialGradient id={`lq${id}`} cx="50%" cy="45%" r="60%">
            <stop offset="0" stopColor={liquid[0]} />
            <stop offset="1" stopColor={liquid[1]} />
          </radialGradient>
        )}
        <linearGradient id={`cup${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbf6ec" />
          <stop offset="1" stopColor="#cdbfa8" />
        </linearGradient>
        <filter id={`sh${id}`} x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="14" stdDeviation="14" floodColor="#000" floodOpacity=".45" />
        </filter>
      </defs>
      <rect width="400" height="400" fill={`url(#bg${id})`} />
      <circle cx="320" cy="70" r="120" fill="#c68a4a" opacity=".08" />

      {variant === 'beans' && (
        <g>
          {Array.from({ length: 16 }).map((_, i) => (
            <Bean key={i} x={30 + ((i * 97) % 360)} y={30 + ((i * 61) % 340)} r={(i * 47) % 180} s={0.8 + ((i * 13) % 5) / 10} />
          ))}
        </g>
      )}

      {hot && (
        <g filter={`url(#sh${id})`}>
          <rect x="262" y="185" width="70" height="30" rx="15" fill={`url(#cup${id})`} />
          <circle cx="200" cy="200" r="150" fill={`url(#cup${id})`} />
          <circle cx="200" cy="200" r="128" fill="none" stroke="#b8a68a" strokeWidth="2" opacity=".6" />
          <circle cx="200" cy="200" r="98" fill="#f4ecdd" />
          <circle cx="200" cy="200" r="86" fill={`url(#lq${id})`} />
          {variant !== 'espresso' && (
            <g opacity=".92">
              <path d="M200 252 C150 222 150 182 178 176 C192 173 200 184 200 190 C200 184 208 173 222 176 C250 182 250 222 200 252Z" fill="#fbf1dd" />
              <path d="M200 240 C170 218 170 190 186 188 C196 187 200 196 200 200 C200 196 204 187 214 188 C230 190 230 218 200 240Z" fill="#d9a46a" opacity=".55" />
            </g>
          )}
          <ellipse cx="170" cy="160" rx="40" ry="12" fill="#fff" opacity=".12" transform="rotate(-25 170 160)" />
        </g>
      )}

      {variant === 'cold' && (
        <g filter={`url(#sh${id})`}>
          <rect x="228" y="40" width="14" height="190" rx="7" fill="#6b705c" transform="rotate(28 235 135)" />
          <circle cx="200" cy="205" r="140" fill="#e9dfcd" opacity=".35" />
          <circle cx="200" cy="205" r="124" fill="#1b0f09" />
          <circle cx="200" cy="205" r="124" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="3" />
          {[[150, 170, 12], [235, 160, -8], [180, 245, 20], [250, 230, -18], [205, 195, 5]].map(([x, y, r], i) => (
            <rect key={i} x={x - 30} y={y - 30} width="60" height="60" rx="12" fill="#f3efe6" opacity=".35" transform={`rotate(${r} ${x} ${y})`} stroke="#fff" strokeOpacity=".6" />
          ))}
          <circle cx="200" cy="205" r="124" fill="url(#shine)" opacity=".15" />
        </g>
      )}
    </svg>
  )
}
