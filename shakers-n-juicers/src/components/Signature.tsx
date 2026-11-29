import { ChevronLeft, ChevronRight } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { PRODUCTS } from '../data/content'
import { hasWebGL, prefersReducedMotion, useMediaQuery } from '../lib/utils'
import { scrollToId } from '../lib/scroll'
import { Eyebrow, Reveal, SplitHeading } from './Reveal'
import { FramedPhoto, Photo } from './Photo'

const JuiceGlass = lazy(() => import('../three/JuiceGlass'))
const signature = PRODUCTS.filter((p) => p.featured)

export default function Signature() {
  const root = useRef<HTMLElement>(null)
  const rail = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  const [webgl] = useState(() => hasWebGL() && !prefersReducedMotion())
  const mobile = useMediaQuery('(max-width: 767px)')

  useEffect(() => {
    if (!root.current) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '120px' })
    io.observe(root.current)
    return () => io.disconnect()
  }, [])
  const slide = (d: number) => rail.current?.scrollBy({ left: d * 320, behavior: 'smooth' })

  return (
    <section id="signature" ref={root} className="relative overflow-hidden bg-forest py-20 text-coconut sm:py-28" aria-labelledby="sig-title">
      <div className="container-x">
        <div className="grid items-center gap-8 lg:grid-cols-2">
          <div>
            <Reveal><Eyebrow dark>Signature drinks</Eyebrow></Reveal>
            <SplitHeading id="sig-title" text="Made *Fresh.* Served with Love." accent="italic text-mango" className="mt-4 text-4xl font-semibold leading-[1.05] sm:text-6xl" />
            <Reveal delay={0.1}><p className="mt-6 max-w-md text-lg leading-relaxed text-coconut/75">From a carved watermelon bowl to a coconut topped with dry fruits — these are the ones people order again and again.</p></Reveal>
            <Reveal delay={0.2} className="mt-8 flex flex-wrap gap-3">
              <button onClick={() => scrollToId('menu')} className="btn btn-primary">See the full menu</button>
              <button onClick={() => scrollToId('location')} className="btn btn-glass">Find the shop</button>
            </Reveal>
          </div>
          <div className="relative h-[380px] sm:h-[460px]" data-cursor="">
            <div className="absolute inset-x-[10%] top-[8%] h-[84%] rounded-full bg-[radial-gradient(circle,rgba(242,165,22,.28),rgba(242,165,22,0)_65%)]" />
            {webgl ? (
              <Suspense fallback={null}><JuiceGlass quality={mobile ? 'low' : 'high'} active={visible} /></Suspense>
            ) : (
              <div className="grid h-full place-items-center"><div className="print w-48 -rotate-3"><Photo name="watermelon-juice" alt="Watermelon juice in a glass mug" /></div></div>
            )}
            <p className="absolute -bottom-5 left-0 right-0 hidden text-center md:block text-[11px] uppercase tracking-[.22em] text-coconut/40">Move your mouse over the glass</p>
          </div>
        </div>

        <div className="mt-14 flex items-end justify-between">
          <h3 className="font-display text-2xl font-semibold">Customer favourites</h3>
          <div className="hidden gap-2 sm:flex">
            <button onClick={() => slide(-1)} className="btn-glass grid h-11 w-11 place-items-center rounded-full" aria-label="Scroll left"><ChevronLeft size={18} /></button>
            <button onClick={() => slide(1)} className="btn-glass grid h-11 w-11 place-items-center rounded-full" aria-label="Scroll right"><ChevronRight size={18} /></button>
          </div>
        </div>
        <div ref={rail} className="no-scrollbar -mx-5 mt-6 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-2 sm:mx-0 sm:px-0">
          {signature.map((p, i) => (
            <Reveal key={p.id} delay={i * 0.08} className="w-[260px] shrink-0 snap-start sm:w-[300px]">
              <article className="overflow-hidden rounded-[20px] bg-forest-800 ring-1 ring-white/10">
                <FramedPhoto name={p.photo} alt={p.name} ratio="4/5" />
                <div className="p-5">
                  <p className="text-[11px] font-bold uppercase tracking-[.18em] text-mango">0{i + 1}</p>
                  <h4 className="mt-1 font-display text-xl font-semibold leading-snug">{p.name}</h4>
                  <p className="mt-2 text-sm leading-relaxed text-coconut/65">{p.blurb}</p>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
