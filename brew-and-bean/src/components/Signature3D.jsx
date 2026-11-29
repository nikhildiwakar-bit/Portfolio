import { lazy, Suspense, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Hand, Info, Plus } from 'lucide-react'
import SectionHeading from './ui/SectionHeading'
import CoffeeArt from './ui/CoffeeArt'
import Button from './ui/Button'
import ProductModal from './ProductModal'
import { products, showcaseIds } from '../data/products'
import { money, useCart } from '../context/CartContext'

const ShowcaseScene = lazy(() => import('./three/ShowcaseScene'))
const picks = showcaseIds.map((id) => products.find((p) => p.id === id))

export default function Signature3D() {
  const { add } = useCart()
  const [active, setActive] = useState(picks[0])
  const [details, setDetails] = useState(null)
  const fallback = <CoffeeArt variant={active.art} className="h-full w-full rounded-[2rem]" />

  return (
    <section id="signature" className="relative overflow-hidden bg-ink py-24 text-cream sm:py-32">
      <div className="container-x">
        <SectionHeading light eyebrow="04 · Signature drinks" title="Four we’d pick for you" text="Choose one, then drag the cup to turn it. Each drink gets its own pattern on top." />

        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="relative lg:col-span-7">
                        <div className="relative h-[380px] sm:h-[500px] lg:h-[620px]">
              <Suspense fallback={fallback}>
                <ShowcaseScene tex={active.tex} fallback={fallback} />
              </Suspense>
              <p className="pointer-events-none absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-2 text-xs uppercase tracking-[0.18em] text-cream/50">
                <Hand className="h-3.5 w-3.5" /> Drag to rotate
              </p>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div role="tablist" aria-label="Signature drinks" className="grid grid-cols-2 gap-2">
              {picks.map((p) => {
                const on = p.id === active.id
                return (
                  <button
                    key={p.id}
                    role="tab"
                    type="button"
                    aria-selected={on}
                    onClick={() => setActive(p)}
                    className={`rounded-md border px-4 py-3 text-left transition-colors duration-300 ${on ? 'border-caramel bg-caramel/10' : 'border-cream/15 hover:border-cream/40'}`}
                  >
                    <span className="block font-serif text-lg leading-tight">{p.name}</span>
                    <span className="text-sm text-caramel">{money(p.price)}</span>
                  </button>
                )
              })}
            </div>

            <div className="mt-8 min-h-[290px]" role="tabpanel">
              <AnimatePresence mode="wait">
                <motion.div key={active.id} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.35 }}>
                  <p className="text-xs uppercase tracking-[0.2em] text-caramel-400">{active.tag}</p>
                  <h3 className="mt-2 font-serif text-4xl">{active.name}</h3>
                  <p className="mt-4 leading-relaxed text-cream/70">{active.description}</p>
                  <ul className="mt-5 flex flex-wrap gap-2">
                    {active.taste.map((t) => <li key={t} className="rounded-sm border border-cream/20 px-3 py-1 text-xs text-cream/80">{t}</li>)}
                  </ul>
                  <div className="mt-8 flex flex-wrap items-center gap-3">
                    <Button onClick={() => add(active)}><Plus className="h-4 w-4" /> Add to Cart · {money(active.price)}</Button>
                    <Button variant="outline" onClick={() => setDetails(active)}><Info className="h-4 w-4" /> Details</Button>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
      <ProductModal product={details} onClose={() => setDetails(null)} />
    </section>
  )
}
