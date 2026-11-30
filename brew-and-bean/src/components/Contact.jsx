import { ArrowUpRight, Mail, MapPin, Phone } from 'lucide-react'
import SectionHeading from './ui/SectionHeading'
import Reveal from './ui/Reveal'
import { SocialLinks } from './ui/Social'
import { cafe, hours } from '../data/content'
import { useOpenStatus } from '../hooks/useOpenStatus'

const ADDRESS = cafe.address.join(', ')
const MAPS_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`Brew & Bean, ${ADDRESS}`)}`

const EMBED_URL = 'https://www.google.com/maps?q=Indiranagar%2C%20Bengaluru&output=embed'

export default function Contact() {
  const { today, open } = useOpenStatus()

  return (
    <section id="contact" className="bg-beige-300/40 py-24 sm:py-32">
      <div className="container-x">
        <SectionHeading eyebrow="09 · Visit" title="Find us in Indiranagar" text="Five minutes’ walk from the 100 Feet Road end. Walk-ins are always fine, no booking needed." />

        <div className="grid gap-px overflow-hidden rounded-md border border-espresso/15 bg-espresso/15 lg:grid-cols-12">
          <Reveal className="space-y-10 bg-cream-50 p-8 sm:p-10 lg:col-span-5">
            <ul className="space-y-6">
              <li className="flex gap-4">
                <MapPin className="mt-1 h-5 w-5 shrink-0 text-caramel-600" />
                <address className="not-italic leading-relaxed text-espresso/80">{cafe.address[0]}<br />{cafe.address[1]}</address>
              </li>
              <li className="flex gap-4">
                <Phone className="mt-1 h-5 w-5 shrink-0 text-caramel-600" />
                <a href={cafe.phoneHref} className="text-espresso/80 hover:text-caramel-600">{cafe.phone}</a>
              </li>
              <li className="flex gap-4">
                <Mail className="mt-1 h-5 w-5 shrink-0 text-caramel-600" />
                <a href={`mailto:${cafe.email}`} className="text-espresso/80 hover:text-caramel-600">{cafe.email}</a>
              </li>
            </ul>

            <div>
              <div className="flex items-baseline justify-between border-b border-espresso/15 pb-3">
                <h3 className="font-serif text-2xl">Hours</h3>
                <span className={`flex items-center gap-2 text-xs uppercase tracking-[0.16em] ${open ? 'text-olive-600' : 'text-espresso/50'}`}>
                  <span className={`h-2 w-2 rounded-full ${open ? 'bg-green-600' : 'bg-espresso/30'}`} />{open ? 'Open now' : 'Closed now'}
                </span>
              </div>
              <ul className="mt-4 space-y-2 text-sm">
                {hours.map((h) => (
                  <li key={h.days} className={`flex justify-between ${h === today ? 'font-medium text-espresso' : 'text-espresso/65'}`}>
                    <span>{h.days}</span><span className="tabular-nums">{h.time}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="border-b border-espresso/15 pb-3 font-serif text-2xl">Good to know</h3>
              <ul className="mt-4 space-y-2 text-sm text-espresso/70">
                <li>Dine-in, takeaway and delivery</li>
                <li>UPI, cards and cash accepted</li>
                <li>Free Wi-Fi, with plenty of power sockets</li>
                <li>Vegetarian and vegan options on the menu</li>
              </ul>
            </div>

            <div className="text-espresso">
              <p className="mb-4 text-xs uppercase tracking-[0.25em] text-espresso/50">Follow along</p>
              <SocialLinks />
            </div>
          </Reveal>

          <Reveal delay={0.1} className="relative min-h-[420px] bg-espresso lg:col-span-7">
            {/* Placeholder location: swap EMBED_URL for the real café once the final address is known */}
            <iframe title="Map showing Brew & Bean in Indiranagar, Bengaluru" src={EMBED_URL} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="absolute inset-0 h-full w-full border-0 grayscale-[0.4] sepia-[0.25]" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ink/80 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 flex flex-col gap-4 p-6 text-cream sm:flex-row sm:items-end sm:justify-between sm:p-8">
              <div>
                <p className="font-serif text-2xl">Brew &amp; Bean</p>
                <p className="mt-1 text-sm text-cream/70">{ADDRESS}</p>
              </div>
              <a href={MAPS_URL} target="_blank" rel="noopener noreferrer" className="group inline-flex shrink-0 items-center justify-center gap-2 rounded-sm bg-cream px-6 py-4 text-xs font-medium uppercase tracking-[0.16em] text-espresso transition-colors hover:bg-caramel">
                Open in Google Maps <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </a>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
