import { Quote, Star } from 'lucide-react'
import SectionHeading from './ui/SectionHeading'
import Reveal from './ui/Reveal'
import { testimonials } from '../data/content'

export default function Testimonials() {
  return (
    <section className="bg-cream-50 py-24 sm:py-32">
      <div className="container-x">
        <SectionHeading eyebrow="Kind Words" title="Loved by Our Regulars" text="Don’t take our word for it — here’s what the people who start their day with us say." />
        <div className="grid gap-6 md:grid-cols-3">
          {testimonials.map((t, i) => (
            <Reveal key={t.name} delay={i * 0.12} className={i === 1 ? 'md:-translate-y-6' : ''}>
              <figure className={`relative flex h-full flex-col rounded-3xl p-8 transition-all duration-500 hover:-translate-y-1 hover:shadow-2xl hover:shadow-espresso/15 ${i === 1 ? 'bg-espresso text-cream' : 'bg-cream ring-1 ring-espresso/10'}`}>
                <Quote className="h-9 w-9 text-caramel" strokeWidth={1.3} aria-hidden="true" />
                <div className="mt-5 flex gap-0.5 text-caramel" role="img" aria-label={`${t.rating} out of 5 stars`}>
                  {Array.from({ length: t.rating }).map((_, k) => <Star key={k} className="h-4 w-4 fill-current" />)}
                </div>
                <blockquote className="mt-5 flex-1 font-serif text-lg leading-relaxed">“{t.text}”</blockquote>
                <figcaption className="mt-8 flex items-center gap-3 border-t border-current/10 pt-6">
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-caramel font-serif text-lg text-ink">{t.name[0]}</span>
                  <span>
                    <span className="block text-sm font-semibold">{t.name}</span>
                    <span className={`block text-xs ${i === 1 ? 'text-cream/60' : 'text-espresso/55'}`}>{t.role}</span>
                  </span>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
