import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import SectionHeading from './ui/SectionHeading'
import Reveal from './ui/Reveal'
import { menu } from '../data/content'
import { money } from '../context/CartContext'

export default function Menu() {
  const [activeId, setActiveId] = useState(menu[0].id)
  const group = menu.find((g) => g.id === activeId)

  return (
    <section id="menu" className="bg-cream py-24 sm:py-32">
      <div className="container-x">
        <SectionHeading eyebrow="The Menu" title="Poured With Intention" text="From a quick ristretto to a slow Sunday pour-over — find your perfect cup." />

        <Reveal>
          <div role="tablist" aria-label="Menu categories" className="mx-auto mb-12 flex max-w-full gap-2 overflow-x-auto rounded-full bg-espresso/5 p-1.5 sm:w-fit">
            {menu.map((g) => {
              const on = g.id === activeId
              return (
                <button
                  key={g.id}
                  role="tab"
                  type="button"
                  id={`tab-${g.id}`}
                  aria-selected={on}
                  aria-controls={`panel-${g.id}`}
                  onClick={() => setActiveId(g.id)}
                  className={`relative whitespace-nowrap rounded-full px-5 py-2.5 text-sm font-medium transition-colors ${on ? 'text-cream' : 'text-espresso/70 hover:text-espresso'}`}
                >
                  {on && <motion.span layoutId="menu-pill" className="absolute inset-0 rounded-full bg-espresso" transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
                  <span className="relative">{g.title}</span>
                </button>
              )
            })}
          </div>
        </Reveal>

        <div className="mx-auto max-w-4xl rounded-[2rem] border border-espresso/10 bg-cream-50 p-7 shadow-xl shadow-espresso/5 sm:p-12">
          <AnimatePresence mode="wait">
            <motion.div
              key={group.id}
              role="tabpanel"
              id={`panel-${group.id}`}
              aria-labelledby={`tab-${group.id}`}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.35 }}
            >
              <div className="mb-8 text-center">
                <h3 className="font-serif text-3xl">{group.title}</h3>
                <p className="mt-1 text-sm italic text-espresso/55">{group.note}</p>
              </div>
              <ul className="grid gap-x-14 gap-y-7 md:grid-cols-2">
                {group.items.map((item) => (
                  <li key={item.name} className="group">
                    <div className="flex items-baseline gap-3">
                      <h4 className="font-serif text-xl transition-colors group-hover:text-caramel-600">{item.name}</h4>
                      <span className="mb-1 flex-1 border-b border-dotted border-espresso/30" aria-hidden="true" />
                      <span className="font-serif text-lg text-caramel-600 tabular-nums">{money(item.price)}</span>
                    </div>
                    <p className="mt-1 text-sm text-espresso/60">{item.desc}</p>
                  </li>
                ))}
              </ul>
            </motion.div>
          </AnimatePresence>
        </div>
        <p className="mt-8 text-center text-xs text-espresso/50">Oat, almond and soy milk available for +$0.60. Ask about our seasonal specials.</p>
      </div>
    </section>
  )
}
