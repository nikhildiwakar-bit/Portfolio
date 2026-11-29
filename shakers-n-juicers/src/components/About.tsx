import { Bike, Coffee, Package } from 'lucide-react'
import { BRAND, SERVICES } from '../data/content'
import { Photo } from './Photo'
import { Eyebrow, Reveal, SplitHeading } from './Reveal'

const icons = { dine: Coffee, take: Package, deliver: Bike }

export default function About() {
  return (
    <section id="about" className="section-pad bg-paper" aria-labelledby="about-title">
      <div className="container-x grid items-center gap-14 lg:grid-cols-[1.05fr_1fr] lg:gap-20">
        <div className="relative">
          <Reveal>
            <div className="print -rotate-1 rounded-[6px]"><Photo name="storefront" alt="Shakers 'n' Juicers shop front at Times Corner, Vesu" className="rounded-[3px]" /></div>
          </Reveal>
          <Reveal delay={0.15} className="absolute -bottom-8 -right-2 w-[38%] sm:-right-6">
            <div className="print rotate-3 rounded-[6px]"><Photo name="garnished-bowl" alt="Hand holding a dessert bowl topped with grated coconut and carrot flowers" className="rounded-[3px]" /></div>
          </Reveal>
        </div>

        <div className="pt-6 lg:pt-0">
          <Reveal><Eyebrow>About us</Eyebrow></Reveal>
          <SplitHeading id="about-title" text="More than just a *juice* stop." className="mt-4 text-4xl font-semibold leading-[1.05] text-forest sm:text-6xl" />
          <Reveal delay={0.1}>
            <p className="mt-6 max-w-xl text-xl leading-relaxed text-ink/80">Welcome to Shakers 'n' Juicers, your neighbourhood destination for refreshing juices, delicious shakes, and flavourful beverages in Vesu, Surat.</p>
            <p className="mt-4 max-w-xl leading-relaxed text-ink/65">You’ll find us at Times Corner on VIP Road, near SMC Garden. From a chilled Cold Coco to a watermelon bowl or a coconut topped with dry fruits, there is something cool for every craving — and it all fits in {BRAND.priceRange.replace(' per person', '')} a head.</p>
          </Reveal>
          <ul className="mt-9 divide-y divide-ink/10 border-y border-ink/10">
            {SERVICES.map((s, i) => {
              const Icon = icons[s.id]
              return (
                <Reveal key={s.id} delay={0.08 * i}>
                  <li className="flex items-start gap-4 py-5">
                    <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-melon/10 text-melon"><Icon size={18} /></span>
                    <div><h3 className="font-display text-lg font-semibold text-forest">{s.title}</h3><p className="text-sm text-ink/65">{s.text}</p></div>
                  </li>
                </Reveal>
              )
            })}
          </ul>
        </div>
      </div>
    </section>
  )
}
