import { lazy, Suspense, useRef, useState } from 'react'
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion'
import { MapPin } from 'lucide-react'
import CoffeeArt from './ui/CoffeeArt'
import SectionHeading from './ui/SectionHeading'
import { journey } from '../data/story'
import { usePrefersReducedMotion } from '../hooks/useMedia'

const BeanScene = lazy(() => import('./three/BeanScene'))
const dots = ['#718a3c', '#b9a24e', '#8f5a2a', '#573018', '#22110a']

/** Static stacked version for reduced-motion users (no pinned scroll, no WebGL). */
function JourneyList() {
  return (
    <section id="journey" className="bg-ink py-24 text-cream sm:py-32">
      <div className="container-x">
        <SectionHeading light eyebrow="03 · Where it comes from" title="From the hillside to your cup" />
        <ol className="mx-auto max-w-2xl space-y-6">
          {journey.map((s, i) => (
            <li key={s.title} className="rounded-md border border-cream/10 p-7">
              <span className="inline-block h-3 w-3 rounded-full" style={{ background: dots[i] }} />
              <p className="mt-3 text-xs uppercase tracking-[0.2em] text-caramel-400">0{i + 1} · {s.place}</p>
              <h3 className="mt-2 font-serif text-2xl">{s.title}</h3>
              <p className="mt-2 text-cream/70">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

export default function BeansJourney() {
  const reduced = usePrefersReducedMotion()
  const outer = useRef(null)
  const [idx, setIdx] = useState(0)
  const { scrollYProgress } = useScroll({ target: outer, offset: ['start start', 'end end'] })
  useMotionValueEvent(scrollYProgress, 'change', (v) => setIdx(Math.min(journey.length - 1, Math.floor(v * journey.length))))

  if (reduced) return <JourneyList />

  const s = journey[idx]
  const fallback = <CoffeeArt variant="beans" className="h-full w-full opacity-60" />

  return (
    <section id="journey" ref={outer} className="relative h-[480vh] bg-ink text-cream" aria-label="The beans journey">
      <div className="sticky top-0 flex h-screen flex-col overflow-hidden">
        <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_50%,rgba(184,121,69,0.16),transparent_60%)]" />
        <div className="container-x relative flex flex-1 flex-col pt-24 sm:pt-28">
          <p className="text-xs font-medium uppercase tracking-[0.28em] text-caramel-400">03 · Where it comes from</p>

          <div className="grid flex-1 grid-rows-[38%_1fr] items-center gap-2 lg:grid-cols-12 lg:grid-rows-1 lg:gap-8">
            <div className="relative h-full lg:order-2 lg:col-span-6">
              <Suspense fallback={fallback}>
                <BeanScene progress={scrollYProgress} fallback={fallback} />
              </Suspense>
            </div>

            <div className="relative lg:order-1 lg:col-span-6">
              <p aria-hidden="true" className="absolute -top-10 left-0 font-serif text-[9rem] leading-none text-cream/[0.04] sm:text-[14rem]">0{idx + 1}</p>
              <AnimatePresence mode="wait">
                <motion.div key={idx} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -24 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }} className="relative" aria-live="polite">
                  <p className="flex items-center gap-2 text-sm text-caramel-400"><MapPin className="h-4 w-4" /> {s.place}</p>
                  <h2 className="mt-3 font-serif text-4xl leading-tight sm:text-5xl lg:text-6xl">{s.title}</h2>
                  <p className="mt-5 max-w-lg text-base leading-relaxed text-cream/70 sm:text-lg">{s.text}</p>
                  <p className="mt-6 inline-block border-l-2 border-caramel pl-3 text-sm text-caramel-400">{s.stat}</p>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          <div className="relative flex items-center gap-2 pb-8 pt-4 sm:gap-3" role="progressbar" aria-valuemin={1} aria-valuemax={journey.length} aria-valuenow={idx + 1} aria-label="Journey progress">
            {journey.map((j, i) => (
              <div key={j.title} className="flex-1">
                <div className="h-1 overflow-hidden rounded-full bg-cream/15">
                  <motion.div initial={false} animate={{ scaleX: i <= idx ? 1 : 0 }} transition={{ duration: 0.5 }} className="h-full origin-left" style={{ background: dots[i] === '#22110a' ? '#b87945' : dots[i] }} />
                </div>
                <p className={`mt-2 hidden text-[11px] uppercase tracking-widest transition-colors sm:block ${i === idx ? 'text-cream' : 'text-cream/35'}`}>{j.title.split(' ')[0]}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
