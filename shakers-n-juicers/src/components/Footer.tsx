import { ArrowUp } from 'lucide-react'
import { BRAND, LINKS, NAV } from '../data/content'
import { scrollToId } from '../lib/scroll'

export default function Footer() {
  return (
    <footer className="bg-forest-950 text-coconut/70">
      <div className="container-x grid gap-10 border-t border-white/10 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <p className="font-display text-2xl font-semibold text-coconut">{BRAND.name}</p>
          <p className="mt-3 max-w-xs text-sm">{BRAND.tagline}. Dine-in, takeaway and home delivery in Vesu, Surat.</p>
        </div>
        <nav aria-label="Footer">
          <p className="font-bold text-coconut">Explore</p>
          <ul className="mt-3 space-y-2 text-sm">
            {NAV.map((n) => <li key={n.id}><a href={`#${n.id}`} onClick={(e) => { e.preventDefault(); scrollToId(n.id) }} className="hover:text-mango">{n.label}</a></li>)}
          </ul>
        </nav>
        <div className="text-sm">
          <p className="font-bold text-coconut">Visit</p>
          <address className="mt-3 not-italic">{BRAND.addressLines.map((l) => <span key={l} className="block">{l}</span>)}</address>
          <a href={LINKS.tel} className="mt-3 block font-semibold text-mango">{BRAND.phoneDisplay}</a>
          <a href={BRAND.zomatoUrl} target="_blank" rel="noopener noreferrer" className="mt-2 block hover:text-mango">Zomato</a>
          <a href={BRAND.instagramUrl} target="_blank" rel="noopener noreferrer" className="mt-2 block hover:text-mango">Instagram @{BRAND.instagramHandle}</a>
        </div>
      </div>
      <div className="container-x flex items-center justify-between border-t border-white/10 py-6 text-xs">
        <p>© {new Date().getFullYear()} {BRAND.name}. All rights reserved.</p>
        <button onClick={() => scrollToId('home')} className="btn-glass flex items-center gap-2 rounded-full px-4 py-2 text-coconut" aria-label="Back to top"><ArrowUp size={14} /> Top</button>
      </div>
    </footer>
  )
}
