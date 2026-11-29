import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, X, ZoomIn } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { GALLERY, img } from '../data/content'
import { lockScroll } from '../lib/scroll'
import { Eyebrow, Reveal, SplitHeading } from './Reveal'

const tags = ['All', ...Array.from(new Set(GALLERY.map((g) => g.tag)))]

export default function Gallery() {
  const [tag, setTag] = useState('All')
  const [idx, setIdx] = useState<number | null>(null)
  const items = tag === 'All' ? GALLERY : GALLERY.filter((g) => g.tag === tag)
  const close = useCallback(() => setIdx(null), [])
  const step = useCallback((d: number) => setIdx((i) => (i === null ? i : (i + d + items.length) % items.length)), [items.length])

  useEffect(() => {
    if (idx === null) return
    lockScroll(true)
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1) }
    window.addEventListener('keydown', k)
    return () => { window.removeEventListener('keydown', k); lockScroll(false) }
  }, [idx, close, step])

  return (
    <section id="gallery" className="section-pad bg-[#FFEFD6]" aria-labelledby="gallery-title">
      <div className="container-x">
        <div className="mx-auto max-w-3xl text-center">
          <Reveal><Eyebrow>Gallery</Eyebrow></Reveal>
          <SplitHeading id="gallery-title" text="A Feast for the *Eyes*" className="mt-5 text-4xl font-extrabold leading-[1.05] sm:text-6xl" />
        </div>
        <Reveal delay={0.1} className="mt-8">
          <div className="no-scrollbar flex flex-wrap justify-center gap-2" role="tablist" aria-label="Gallery filter">
            {tags.map((t) => (
              <button key={t} role="tab" aria-selected={tag === t} onClick={() => setTag(t)} className={`rounded-full px-4 py-2 text-sm font-bold transition-colors ${tag === t ? 'bg-forest-900 text-coconut' : 'bg-white text-forest-900/70 ring-1 ring-forest-900/10 hover:text-orange'}`}>{t}</button>
            ))}
          </div>
        </Reveal>

        <motion.div layout className="mt-12 columns-2 gap-4 lg:columns-3 lg:gap-6">
          <AnimatePresence mode="popLayout">
            {items.map((g, i) => (
              <motion.figure key={g.id} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.5 }} className="group relative mb-4 break-inside-avoid overflow-hidden rounded-3xl lg:mb-6">
                <button onClick={() => setIdx(i)} data-cursor="View" className="block w-full text-left" aria-label={`Open photo: ${g.title}`}>
                  <img src={img(g.file)} alt={g.alt} loading="lazy" className="w-full object-cover transition-transform duration-700 group-hover:scale-110" style={{ aspectRatio: g.ratio }} />
                  <span className="absolute inset-0 flex items-end justify-between bg-gradient-to-t from-forest-950/80 via-transparent to-transparent p-4 opacity-0 transition-opacity duration-500 group-hover:opacity-100 group-focus-visible:opacity-100">
                    <span className="font-display text-lg font-extrabold text-coconut">{g.title}</span>
                    <ZoomIn size={20} className="text-mango" />
                  </span>
                </button>
              </motion.figure>
            ))}
          </AnimatePresence>
        </motion.div>
      </div>

      <AnimatePresence>
        {idx !== null && items[idx] && (
          <motion.div className="fixed inset-0 z-[100] grid place-items-center bg-forest-950/92 p-4 backdrop-blur-md" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} role="dialog" aria-modal="true" aria-label="Photo viewer">
            <button onClick={close} className="btn-glass absolute right-4 top-4 grid h-12 w-12 place-items-center rounded-full" aria-label="Close"><X size={22} /></button>
            <button onClick={(e) => { e.stopPropagation(); step(-1) }} className="btn-glass absolute left-3 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full sm:left-8" aria-label="Previous photo"><ChevronLeft size={22} /></button>
            <button onClick={(e) => { e.stopPropagation(); step(1) }} className="btn-glass absolute right-3 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full sm:right-8" aria-label="Next photo"><ChevronRight size={22} /></button>
            <AnimatePresence mode="wait">
              <motion.figure key={items[idx].id} className="max-h-[88vh] max-w-[min(92vw,560px)]" initial={{ opacity: 0, scale: 0.92, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.35 }} onClick={(e) => e.stopPropagation()}>
                <img src={img(items[idx].file)} alt={items[idx].alt} className="max-h-[78vh] rounded-3xl object-contain shadow-2xl" />
                <figcaption className="mt-4 text-center font-display text-xl font-extrabold text-coconut">{items[idx].title}</figcaption>
              </motion.figure>
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
