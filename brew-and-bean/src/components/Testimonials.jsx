import SectionHeading from './ui/SectionHeading'
import Reveal from './ui/Reveal'
import { testimonials } from '../data/content'

const Who = ({ t }) => (
  <figcaption className="mt-6 text-sm">
    <span className="font-medium text-espresso">{t.name}</span>
    <span className="text-espresso/50"> · {t.role}</span>
  </figcaption>
)

export default function Testimonials() {
  const [lead, ...rest] = testimonials
  return (
    <section className="bg-cream py-24 sm:py-32">
      <div className="container-x">
        <SectionHeading eyebrow="08 · From our regulars" title="What people say after a few visits" />
        <div className="grid gap-12 border-t border-espresso/20 pt-12 lg:grid-cols-12 lg:gap-16">
          <Reveal as="figure" className="lg:col-span-7">
            <blockquote className="font-serif text-3xl leading-snug sm:text-4xl">“{lead.text}”</blockquote>
            <Who t={lead} />
          </Reveal>
          <div className="space-y-10 lg:col-span-5">
            {rest.map((t, i) => (
              <Reveal as="figure" key={t.name} delay={0.1 + i * 0.1} className={i ? 'border-t border-espresso/15 pt-10' : ''}>
                <blockquote className="text-lg leading-relaxed text-espresso/80">“{t.text}”</blockquote>
                <Who t={t} />
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
