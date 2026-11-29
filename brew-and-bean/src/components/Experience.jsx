import { Armchair, Coffee, Flame, Leaf } from 'lucide-react'
import SectionHeading from './ui/SectionHeading'
import Reveal from './ui/Reveal'
import { experience } from '../data/content'

const icons = { Flame, Coffee, Leaf, Armchair }

export default function Experience() {
  return (
    <section className="relative overflow-hidden bg-espresso-900 py-24 text-cream sm:py-32" aria-labelledby="experience-title">
      <div className="pointer-events-none absolute -right-40 -top-40 h-96 w-96 rounded-full bg-caramel/10 blur-3xl" aria-hidden="true" />
      <div className="container-x relative">
        <SectionHeading light eyebrow="The Coffee Experience" title="More Than Just a Cup" text="Every detail, from the roast to the room, is designed to slow you down and make the moment count." />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {experience.map((e, i) => {
            const Icon = icons[e.icon]
            return (
              <Reveal key={e.title} delay={i * 0.1}>
                <div className="group h-full rounded-3xl border border-cream/10 bg-gradient-to-b from-cream/[0.06] to-transparent p-8 transition-all duration-500 hover:-translate-y-2 hover:border-caramel/50 hover:from-caramel/15">
                  <div className="grid h-14 w-14 place-items-center rounded-2xl bg-caramel/15 text-caramel transition-all duration-500 group-hover:rotate-6 group-hover:bg-caramel group-hover:text-ink">
                    <Icon className="h-6 w-6" strokeWidth={1.5} />
                  </div>
                  <h3 className="mt-7 font-serif text-2xl">{e.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-cream/65">{e.text}</p>
                </div>
              </Reveal>
            )
          })}
        </div>
      </div>
    </section>
  )
}
