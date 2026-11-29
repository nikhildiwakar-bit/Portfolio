import { MARQUEE } from '../data/content'
import { FruitArt, type FruitKind } from './FruitArt'

const kinds: FruitKind[] = ['orange', 'strawberry', 'melon', 'mango', 'lime']

export default function Marquee() {
  const row = [...MARQUEE, ...MARQUEE]
  return (
    <div className="relative z-10 -mt-px overflow-hidden bg-gradient-to-r from-orange via-melon to-orange py-4 text-coconut" aria-hidden>
      <div className="marquee-track flex items-center gap-8 whitespace-nowrap font-display text-xl font-extrabold uppercase tracking-wide sm:text-2xl">
        {[...row, ...row].map((t, i) => (
          <span key={i} className="flex items-center gap-8">{t}<FruitArt kind={kinds[i % kinds.length]} size={28} /></span>
        ))}
      </div>
    </div>
  )
}
