import { img, SERVICES } from '../data/content'
import { Eyebrow, Reveal, SplitHeading } from './Reveal'
import { FruitArt } from './FruitArt'
import { Coffee, Package, Bike } from 'lucide-react'

const icons = { dine: Coffee, take: Package, deliver: Bike }

export default function About() {
  return (
    <section id="about" className="section-pad relative overflow-hidden bg-coconut" aria-labelledby="about-title">
      <FruitArt kind="mango" size={160} className="float absolute right-[4%] top-16 opacity-70" />
      <FruitArt kind="lime" size={110} className="float absolute bottom-20 left-[3%] opacity-60" style={{ ['--d' as string]: '9s' }} />
      <div className="container-x grid items-center gap-14 lg:grid-cols-[1fr_1.05fr]">
        <div className="relative mx-auto h-[440px] w-full max-w-[520px] sm:h-[560px]">
          <Reveal className="absolute left-0 top-0 w-[58%]" y={60}>
            <img src={img('coconut-rajwadi.webp')} alt="Coconut Rajwadi served in a whole coconut" loading="lazy" className="aspect-[4/5] w-full rounded-[28px] object-cover shadow-card" style={{ transform: 'rotate(-4deg)' }} />
          </Reveal>
          <Reveal className="absolute bottom-0 right-0 w-[56%]" y={80} delay={0.15}>
            <img src={img('fruit-shake.webp')} alt="Layered fruit shake in a glass mug" loading="lazy" className="aspect-[4/5] w-full rounded-[28px] object-cover shadow-card ring-8 ring-coconut" style={{ transform: 'rotate(5deg)' }} />
          </Reveal>
          <div className="absolute right-3 top-6 grid h-32 w-32 place-items-center" aria-hidden>
            <svg viewBox="0 0 120 120" className="absolute inset-0 h-full w-full animate-[spin_22s_linear_infinite]">
              <defs><path id="circ" d="M60 60m-46 0a46 46 0 1 1 92 0a46 46 0 1 1-92 0" /></defs>
              <text fontSize="11.5" fontWeight="700" letterSpacing="3" fill="#E8620A"><textPath href="#circ">VESU • SURAT • FRESH • SHAKES • JUICES •</textPath></text>
            </svg>
            <FruitArt kind="strawberry" size={44} />
          </div>
        </div>

        <div>
          <Reveal><Eyebrow>About us</Eyebrow></Reveal>
          <SplitHeading id="about-title" text="More Than Just a *Juice* Stop." className="mt-5 text-4xl font-extrabold leading-[1.05] sm:text-6xl" />
          <Reveal delay={0.1}>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-forest-900/70">
              Welcome to Shakers 'n' Juicers, your neighbourhood destination for refreshing juices, delicious shakes, and flavourful beverages in Vesu, Surat.
            </p>
            <p className="mt-4 max-w-xl leading-relaxed text-forest-900/60">
              Find us on VIP Road near SMC Garden — from a chilled Cold Coco to a watermelon bowl or a coconut topped with dry fruits, there is something cool for every craving.
            </p>
          </Reveal>
          <div className="mt-9 grid gap-4 sm:grid-cols-3">
            {SERVICES.map((s, i) => {
              const Icon = icons[s.id]
              return (
                <Reveal key={s.id} delay={0.1 + i * 0.1}>
                  <div className="h-full rounded-3xl bg-white p-5 shadow-card ring-1 ring-forest-900/5">
                    <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-mango to-orange text-white"><Icon size={20} /></span>
                    <h3 className="mt-4 font-display text-lg font-extrabold">{s.title}</h3>
                    <p className="mt-1 text-sm text-forest-900/60">{s.text}</p>
                  </div>
                </Reveal>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
