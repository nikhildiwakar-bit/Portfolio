import { useEffect, useState } from 'react'
import { ArrowUpRight, Clock, Mail, MapPin, Phone } from 'lucide-react'
import SectionHeading from './ui/SectionHeading'
import Reveal from './ui/Reveal'
import { SocialLinks } from './ui/Social'
import CoffeeImage from './ui/CoffeeImage'
import { hours, images } from '../data/content'

const ADDRESS = '128 Roastery Lane, Old Town, Portland, OR 97205'
const MAPS_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ADDRESS)}`

function useOpenStatus() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60000)
    return () => clearInterval(t)
  }, [])
  const today = hours.find((h) => h.on.includes(now.getDay()))
  const h = now.getHours() + now.getMinutes() / 60
  return { today, open: today.open[0] <= h && h < today.open[1] }
}

export default function Contact() {
  const { today, open } = useOpenStatus()

  return (
    <section id="contact" className="bg-beige-300/50 py-24 sm:py-32">
      <div className="container-x">
        <SectionHeading eyebrow="Visit Us" title="Find Your Corner" text="Pull up a chair. The kettle is on and the grinder is warm." />
        <Reveal className="mb-6">
          <div className="relative overflow-hidden rounded-3xl">
            <CoffeeImage src={images.visit} art="beans" alt="Inside the Brew & Bean café: warm timber counter, espresso machine and pastry display" scrollZoom className="aspect-[16/8] w-full sm:aspect-[21/8]" />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-transparent" />
            <p className="absolute bottom-5 left-6 font-serif text-xl text-cream sm:text-3xl">Warm timber, good light, better coffee.</p>
          </div>
        </Reveal>
        <div className="grid gap-6 lg:grid-cols-12">
          <Reveal className="space-y-6 lg:col-span-5">
            <div className="rounded-3xl bg-cream-50 p-8 shadow-sm ring-1 ring-espresso/10">
              <ul className="space-y-6">
                <li className="flex gap-4">
                  <MapPin className="mt-1 h-5 w-5 shrink-0 text-caramel-600" />
                  <div><p className="font-serif text-lg">Address</p><address className="not-italic text-espresso/70">128 Roastery Lane, Old Town<br />Portland, OR 97205</address></div>
                </li>
                <li className="flex gap-4">
                  <Phone className="mt-1 h-5 w-5 shrink-0 text-caramel-600" />
                  <div><p className="font-serif text-lg">Phone</p><a href="tel:+15035550142" className="text-espresso/70 hover:text-caramel-600">+1 (503) 555-0142</a></div>
                </li>
                <li className="flex gap-4">
                  <Mail className="mt-1 h-5 w-5 shrink-0 text-caramel-600" />
                  <div><p className="font-serif text-lg">Email</p><a href="mailto:hello@brewandbean.example" className="text-espresso/70 hover:text-caramel-600">hello@brewandbean.example</a></div>
                </li>
              </ul>
              <div className="mt-8 border-t border-espresso/10 pt-6 text-espresso">
                <p className="mb-4 text-xs uppercase tracking-[0.25em] text-espresso/55">Follow along</p>
                <SocialLinks />
              </div>
            </div>

            <div className="rounded-3xl bg-espresso p-8 text-cream">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-3 font-serif text-2xl"><Clock className="h-5 w-5 text-caramel" /> Opening Hours</h3>
                <span className={`flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${open ? 'bg-olive/40 text-cream' : 'bg-cream/10 text-cream/70'}`}>
                  <span className={`h-2 w-2 rounded-full ${open ? 'animate-pulse bg-green-400' : 'bg-red-400'}`} />{open ? 'Open now' : 'Closed now'}
                </span>
              </div>
              <ul className="mt-6 space-y-3 text-sm">
                {hours.map((h) => (
                  <li key={h.days} className={`flex justify-between border-b border-cream/10 pb-3 last:border-0 last:pb-0 ${h === today ? 'text-caramel-400' : 'text-cream/75'}`}>
                    <span>{h.days}</span><span className="tabular-nums">{h.time}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>

          <Reveal delay={0.15} className="lg:col-span-7">
            <div className="relative h-full min-h-[420px] overflow-hidden rounded-3xl bg-[#e8dcc4] ring-1 ring-espresso/10">
              {/* Map placeholder — swap for a Google Maps <iframe> embed in production */}
              <svg viewBox="0 0 600 500" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
                <rect width="600" height="500" fill="#e8dcc4" />
                <path d="M0 330 C120 300 200 380 330 330 S520 260 600 300 V500 H0Z" fill="#b9c4b0" opacity=".55" />
                <g stroke="#fbf6ec" strokeLinecap="round" fill="none">
                  <path d="M-10 120 L610 180" strokeWidth="14" /><path d="M120 -10 L200 510" strokeWidth="12" />
                  <path d="M380 -10 L330 510" strokeWidth="16" /><path d="M-10 410 L610 380" strokeWidth="10" />
                  <path d="M0 250 L600 240" strokeWidth="7" /><path d="M500 -10 L560 510" strokeWidth="7" />
                </g>
                <g fill="#d8c8a6"><rect x="140" y="30" width="80" height="60" rx="6" /><rect x="410" y="60" width="70" height="80" rx="6" /><rect x="40" y="270" width="60" height="70" rx="6" /><rect x="420" y="270" width="110" height="60" rx="6" /></g>
                <g fill="#9fae8c"><rect x="220" y="260" width="90" height="70" rx="10" /></g>
              </svg>
              <div className="absolute left-[54%] top-[44%] -translate-x-1/2 -translate-y-full">
                <div className="relative flex flex-col items-center">
                  <span className="absolute -bottom-1 h-3 w-8 animate-ping rounded-full bg-caramel/50" />
                  <div className="relative grid h-14 w-14 place-items-center rounded-full rounded-bl-none bg-espresso text-caramel shadow-xl [transform:rotate(-45deg)]">
                    <MapPin className="h-6 w-6 [transform:rotate(45deg)]" />
                  </div>
                </div>
              </div>
              <div className="absolute inset-x-4 bottom-4 flex flex-col gap-4 rounded-2xl bg-cream-50/95 p-5 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-between">
                <div><p className="font-serif text-lg">Brew &amp; Bean Café</p><p className="text-sm text-espresso/65">{ADDRESS}</p></div>
                <a href={MAPS_URL} target="_blank" rel="noopener noreferrer" className="group inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-espresso px-5 py-3 text-sm font-medium text-cream transition hover:bg-caramel hover:text-ink">
                  Open in Google Maps <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </a>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
