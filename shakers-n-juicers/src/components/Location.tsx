import { Clock, MapPin, Navigation, Phone } from 'lucide-react'
import { BRAND, HOURS, LINKS, SERVICES } from '../data/content'
import { Eyebrow, Reveal, SplitHeading } from './Reveal'

export default function Location() {
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long' })
  const anyHours = HOURS.some((h) => h.open && h.close)
  return (
    <section id="location" className="section-pad bg-coconut" aria-labelledby="location-title">
      <div className="container-x">
        <div className="mx-auto max-w-3xl text-center">
          <Reveal><Eyebrow>Location</Eyebrow></Reveal>
          <SplitHeading id="location-title" text="Come *Say* Hello" className="mt-5 text-4xl font-extrabold sm:text-6xl" />
        </div>
        <div className="mt-12 grid gap-6 lg:grid-cols-[1.25fr_1fr]">
          <Reveal>
            <div className="h-[340px] overflow-hidden rounded-[32px] shadow-card ring-1 ring-forest-900/10 sm:h-[480px] lg:h-full lg:min-h-[520px]">
              <iframe title={`Map showing ${BRAND.name} in Vesu, Surat`} src={LINKS.mapEmbed} className="h-full w-full border-0" loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
            </div>
          </Reveal>
          <div className="space-y-5">
            <Reveal delay={0.1}>
              <address className="rounded-[28px] bg-forest-900 p-7 not-italic text-coconut shadow-card">
                <p className="flex items-center gap-2 font-display text-2xl font-extrabold"><MapPin className="text-mango" /> {BRAND.name}</p>
                <p className="mt-3 leading-relaxed text-coconut/80">{BRAND.addressLines.map((l) => <span key={l} className="block">{l}</span>)}</p>
                <p className="mt-3 flex items-center gap-2 text-coconut/80"><Phone size={16} className="text-mango" /> <a href={LINKS.tel} className="font-semibold underline-offset-4 hover:underline">{BRAND.phoneDisplay}</a></p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <a href={LINKS.directions} target="_blank" rel="noopener noreferrer" className="btn btn-primary"><Navigation size={16} /> Get Directions</a>
                  <a href={LINKS.tel} className="btn btn-glass"><Phone size={16} /> Call Now</a>
                </div>
              </address>
            </Reveal>
            <Reveal delay={0.15}>
              <div className="rounded-[28px] bg-white p-7 shadow-card ring-1 ring-forest-900/5">
                <h3 className="flex items-center gap-2 font-display text-xl font-extrabold"><Clock className="text-orange" size={20} /> Opening hours</h3>
                <ul className="mt-4 divide-y divide-forest-900/8 text-sm">
                  {HOURS.map((h) => (
                    <li key={h.day} className={`flex justify-between py-2 ${h.day === today ? 'font-bold text-orange-600' : ''}`}>
                      <span>{h.day}</span><span>{h.open && h.close ? `${h.open} – ${h.close}` : 'To be confirmed'}</span>
                    </li>
                  ))}
                </ul>
                {!anyHours && <p className="mt-3 text-xs text-forest-900/55">Timings are being updated — please call <a href={LINKS.tel} className="font-semibold underline">{BRAND.phoneDisplay}</a> to confirm.</p>}
              </div>
            </Reveal>
          </div>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {SERVICES.map((s, i) => (
            <Reveal key={s.id} delay={i * 0.08}>
              <div className="h-full rounded-3xl bg-gradient-to-br from-mango/25 to-orange/15 p-6 ring-1 ring-orange/20">
                <h3 className="font-display text-xl font-extrabold">{s.title}</h3>
                <p className="mt-1 text-sm text-forest-900/65">{s.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
