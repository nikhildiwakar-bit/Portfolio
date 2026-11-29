import Reveal from './Reveal'

/** Left-aligned editorial heading: small numbered label, big serif title, short paragraph beside or below. */
export default function SectionHeading({ eyebrow, title, text, light = false, className = '' }) {
  return (
    <Reveal className={`mb-12 grid gap-6 lg:mb-16 lg:grid-cols-12 lg:gap-10 ${className}`}>
      <div className="lg:col-span-7">
        <p className={`text-xs font-medium uppercase tracking-[0.28em] ${light ? 'text-caramel-400' : 'text-caramel-600'}`}>{eyebrow}</p>
        <h2 className={`mt-4 font-serif text-4xl leading-[1.1] [text-wrap:balance] sm:text-5xl ${light ? 'text-cream' : 'text-espresso'}`}>{title}</h2>
      </div>
      {text && <p className={`text-base leading-relaxed lg:col-span-4 lg:col-start-9 lg:self-end lg:text-lg ${light ? 'text-cream/65' : 'text-espresso/70'}`}>{text}</p>}
    </Reveal>
  )
}
