import SectionHeading from './ui/SectionHeading'
import Reveal from './ui/Reveal'
import VegMark from './ui/VegMark'
import { menu } from '../data/content'
import { money } from '../context/CartContext'

/** The printed menu: every category visible at once, ruled lines and dotted leaders. */
export default function Menu() {
  return (
    <section id="menu" className="bg-beige-300/40 py-24 sm:py-32">
      <div className="container-x">
        <SectionHeading eyebrow="07 · The menu" title="Everything on the counter" text="All items are vegetarian. Prices are in rupees and include GST. Oat, almond or soy milk is ₹50 extra." />

        <div className="grid gap-x-16 gap-y-14 border-t border-espresso/25 pt-10 md:grid-cols-2">
          {menu.map((group, gi) => (
            <Reveal key={group.id} delay={(gi % 2) * 0.1}>
              <div className="flex items-baseline justify-between border-b border-espresso/15 pb-3">
                <h3 className="font-serif text-2xl">{group.title}</h3>
                <p className="text-xs uppercase tracking-[0.18em] text-espresso/50">{group.note}</p>
              </div>
              <ul className="mt-6 space-y-5">
                {group.items.map((item) => (
                  <li key={item.name}>
                    <div className="flex items-baseline gap-3">
                      <h4 className="flex items-center gap-2 font-serif text-lg"><VegMark />{item.name}</h4>
                      <span aria-hidden="true" className="mb-1 flex-1 border-b border-dotted border-espresso/30" />
                      <span className="tabular-nums text-espresso">{money(item.price)}</span>
                    </div>
                    <p className="mt-0.5 text-sm text-espresso/60">{item.desc}</p>
                  </li>
                ))}
              </ul>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
