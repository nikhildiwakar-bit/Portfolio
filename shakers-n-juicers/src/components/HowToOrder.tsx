import { Reveal } from './Reveal'

const steps = [
  { n: '01', t: 'Pick your drink', d: 'Browse the menu and tap Add on anything you like.' },
  { n: '02', t: 'Send your list', d: 'Your order list opens on WhatsApp, ready to send to the shop.' },
  { n: '03', t: 'Sip or pick up', d: 'Dine in, take it away, or ask for home delivery.' },
]
export default function HowToOrder() {
  return (
    <section className="bg-paper py-14" aria-label="How to order">
      <div className="container-x grid gap-8 md:grid-cols-3">
        {steps.map((s, i) => (
          <Reveal key={s.n} delay={i * 0.08}>
            <div className="flex gap-5"><span className="font-display text-5xl font-semibold italic leading-none text-melon/80">{s.n}</span><div><h3 className="font-display text-xl font-semibold text-forest">{s.t}</h3><p className="mt-1 text-sm leading-relaxed text-ink/65">{s.d}</p></div></div>
          </Reveal>
        ))}
      </div>
    </section>
  )
}
