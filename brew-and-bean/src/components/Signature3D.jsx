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
    <section id="signature" className="relative overflow-hidden bg-gradient-to-b from-espresso-800 via-ink to-espresso-900 py-24 text-cream sm:py-32">
      <div className="container-x">
        <SectionHeading light eyebrow="Signature Collection" title="Meet the Collection in 3D" text="Choose a signature, then drag the cup to turn it. Each pour is finished with its own hand-made crema art." />

        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="relative lg:col-span-7">
            <div aria-hidden="true" className="absolute inset-x-10 bottom-10 top-10 rounded-full bg-caramel/20 blur-3xl" />
            <div className="relative h-[380px] sm:h-[500px] lg:h-[620px]">
              <Suspense fallback={fallback}>
                <ShowcaseScene tex={active.tex} fallback={fallback} />
              </Suspense>
              <p className="pointer-events-none absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-ink/60 px-4 py-2 text-xs text-cream/70 backdrop-blur">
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
                    className={`rounded-2xl border px-4 py-3 text-left transition-all duration-300 ${on ? 'border-caramel bg-caramel/15' : 'border-cream/10 bg-cream/5 hover:border-cream/30'}`}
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
                  <p className="eyebrow !text-caramel-400">{active.tag}</p>
                  <h3 className="mt-2 font-serif text-4xl">{active.name}</h3>
                  <p className="mt-4 leading-relaxed text-cream/70">{active.description}</p>
                  <ul className="mt-5 flex flex-wrap gap-2">
                    {active.taste.map((t) => <li key={t} className="rounded-full border border-cream/20 px-3 py-1 text-xs">{t}</li>)}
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
