import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { GALLERY, photo, type GalleryTag } from '../data/content'
import { lockScroll } from '../lib/scroll'
import { Eyebrow, Reveal, SplitHeading } from './Reveal'
import { Photo } from './Photo'

const tags: ('All' | GalleryTag)[] = ['All', 'Store', 'Juices', 'Shakes', 'Coconut', 'Bowls', 'Desserts']
const STEP = 12

export default function Gallery() {
  const [tag, setTag] = useState<'All' | GalleryTag>('All')
  const [shown, setShown] = useState(STEP)
  const [idx, setIdx] = useState<number | null>(null)
  const all = tag === 'All' ? GALLERY : GALLERY.filter((g) => g.tag === tag)
  const items = all.slice(0, shown)
  const close = useCallback(() => setIdx(null), [])
  const step = useCallback((d: number) => setIdx((i) => (i === null ? i : (i + d + all.length) % all.length)), [all.length])

  useEffect(() => {
    if (idx === null) return
    lockScroll(true)
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1) }
    window.addEventListener('keydown', k)
    return () => { window.removeEventListener('keydown', k); lockScroll(false) }
  }, [idx, close, step])

  const cur = idx !== null ? all[idx] : null

  return (
    <section id="gallery" className="section-pad bg-coconut" aria-labelledby="gallery-title">
      <div className="container-x">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <Reveal><Eyebrow>Gallery</Eyebrow></Reveal>
            <SplitHeading id="gallery-title" text="Made to be *photographed*" className="mt-4 text-4xl font-semibold leading-[1.05] text-forest sm:text-6xl" />
          </div>
          <Reveal delay={0.1}><p className="max-w-sm text-ink/65">Every glass, bowl and coconut — straight from our counter. Tap a photo to see it full size.</p></Reveal>
        </div>

        <div className="no-scrollbar -mx-5 mt-9 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" aria-label="Gallery filter">
          {tags.map((t) => (
            <button key={t} role="tab" aria-selected={tag === t} onClick={() => { setTag(t); setShown(STEP) }} className={`shrink-0 rounded-full px-5 py-2.5 text-sm font-bold transition-colors ${tag === t ? 'bg-forest text-white' : 'border border-ink/15 text-ink/70 hover:border-melon hover:text-melon'}`}>{t}</button>
          ))}
        </div>

        <motion.div layout className="mt-10 columns-2 gap-4 md:columns-3 lg:columns-4 lg:gap-5">
          <AnimatePresence mode="popLayout">
            {items.map((g, i) => (
              <motion.figure key={g.id} layout initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.94 }} transition={{ duration: 0.45 }} className="group mb-4 break-inside-avoid lg:mb-5">
                <button onClick={() => setIdx(i)} data-cursor="View" className="print block w-full overflow-hidden rounded-[8px] text-left transition-transform duration-500 hover:-translate-y-1" aria-label={`Open photo: ${g.title}`}>
                  <Photo name={g.photo} alt={g.alt} className="rounded-[4px]" sizes="(min-width:1024px) 22vw, 46vw" />
                  <figcaption className="px-1 pb-1 pt-2.5 font-display text-[15px] font-semibold leading-tight text-forest">{g.title}</figcaption>
                </button>
              </motion.figure>
            ))}
          </AnimatePresence>
        </motion.div>
        {shown < all.length && (
          <div className="mt-8 text-center"><button onClick={() => setShown((s) => s + STEP)} className="btn btn-outline">Show more photos ({all.length - shown})</button></div>
        )}
      </div>

      <AnimatePresence>
        {cur && (
          <motion.div className="fixed inset-0 z-[100] grid place-items-center bg-forest-950/95 p-4 backdrop-blur-md" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} role="dialog" aria-modal="true" aria-label="Photo viewer">
            <button onClick={close} className="btn-glass absolute right-4 top-4 grid h-12 w-12 place-items-center rounded-full" aria-label="Close"><X size={22} /></button>
            <button onClick={(e) => { e.stopPropagation(); step(-1) }} className="btn-glass absolute left-3 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full sm:left-8" aria-label="Previous photo"><ChevronLeft size={22} /></button>
            <button onClick={(e) => { e.stopPropagation(); step(1) }} className="btn-glass absolute right-3 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full sm:right-8" aria-label="Next photo"><ChevronRight size={22} /></button>
            <AnimatePresence mode="wait">
              <motion.figure key={cur.id} initial={{ opacity: 0, scale: 0.96, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.3 }} onClick={(e) => e.stopPropagation()} className="flex max-h-[90vh] max-w-[92vw] flex-col items-center">
                <img src={photo(cur.photo).src} alt={cur.alt} className="max-h-[80vh] max-w-full rounded-xl object-contain shadow-2xl" />
                <figcaption className="mt-4 text-center font-display text-xl font-semibold text-coconut">{cur.title}</figcaption>
              </motion.figure>
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
