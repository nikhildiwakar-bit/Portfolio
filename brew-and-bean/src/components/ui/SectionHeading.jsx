import Reveal from './Reveal'

export default function SectionHeading({ eyebrow, title, text, align = 'center', light = false }) {
  const center = align === 'center'
  return (
    <Reveal className={`mb-14 max-w-2xl ${center ? 'mx-auto text-center' : ''}`}>
      <p className={`eyebrow ${light ? '!text-caramel-400' : ''}`}>{eyebrow}</p>
      <h2 className={`mt-4 font-serif text-4xl leading-tight sm:text-5xl ${light ? 'text-cream' : 'text-espresso'}`}>{title}</h2>
      <span className={`mt-6 block h-px w-16 bg-caramel ${center ? 'mx-auto' : ''}`} />
      {text && <p className={`mt-6 text-base leading-relaxed sm:text-lg ${light ? 'text-cream/70' : 'text-espresso/70'}`}>{text}</p>}
    </Reveal>
  )
}
