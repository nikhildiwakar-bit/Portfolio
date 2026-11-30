import { Clock, MapPin, Navigation, Phone } from 'lucide-react'
import { BRAND, HOURS, HOURS_NOTE, LINKS } from '../data/content'
import { Eyebrow, Reveal, SplitHeading } from './Reveal'
import { Photo } from './Photo'

export default function Location() {
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long' })
  const anyHours = HOURS.some((h) => h.open && h.close)
  return (
    <section id="location" className="section-pad bg-coconut" aria-labelledby="location-title">
      <div className="container-x">
        <Reveal><Eyebrow>Visit us</Eyebrow></Reveal>
        <SplitHeading id="location-title" text="Right at Times Corner, near SMC Garden" className="mt-4 max-w-3xl text-4xl font-semibold leading-[1.05] text-forest sm:text-6xl" />
        <div className="mt-12 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          <Reveal>
            <div className="space-y-5">
              <figure className="paper relative overflow-hidden rounded-[24px] bg-paper ring-1 ring-ink/10">
                <Photo name="storefront" alt="Shakers 'n' Juicers shop front at Times Corner, VIP Road, Vesu" eager />
                <figcaption className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div><p className="font-display text-xl font-semibold text-forest">Look for this shopfront</p><p className="text-sm text-ink/65">Shop No. G-7, Times Corner, VIP Road — near SMC Garden.</p></div>
                  <a href={LINKS.directions} target="_blank" rel="noopener noreferrer" className="btn btn-primary shrink-0"><Navigation size={16} /> Get Directions</a>
                </figcaption>
              </figure>
              <div className="paper h-[320px] overflow-hidden rounded-[24px] ring-1 ring-ink/10 sm:h-[380px]">
                <iframe title={`Map showing ${BRAND.name} in Vesu, Surat`} src={LINKS.mapEmbed} className="h-full w-full border-0" loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
              </div>
            </div>
          </Reveal>
          <div className="space-y-5">
            <Reveal delay={0.08}>
              <address className="rounded-[24px] bg-forest p-7 not-italic text-coconut">
                <p className="flex items-center gap-2 font-display text-2xl font-semibold"><MapPin className="text-mango" size={22} /> {BRAND.name}</p>
                <p className="mt-3 leading-relaxed text-coconut/80">{BRAND.addressLines.map((l) => <span key={l} className="block">{l}</span>)}</p>
                <p className="mt-3 flex items-center gap-2 text-coconut/80"><Phone size={16} className="text-mango" /> <a href={LINKS.tel} className="font-semibold underline-offset-4 hover:underline">{BRAND.phoneDisplay}</a></p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <a href={LINKS.directions} target="_blank" rel="noopener noreferrer" className="btn btn-primary"><Navigation size={16} /> Get Directions</a>
                  <a href={LINKS.tel} className="btn btn-glass"><Phone size={16} /> Call Now</a>
                </div>
              </address>
            </Reveal>
            <Reveal delay={0.14}>
              <div className="paper rounded-[24px] bg-paper p-7 ring-1 ring-ink/5">
                <h3 className="flex items-center gap-2 font-display text-xl font-semibold text-forest"><Clock className="text-melon" size={20} /> Opening hours</h3>
                {anyHours && (
                  <ul className="mt-4 divide-y divide-ink/10 text-sm">
                    {HOURS.map((h) => (
                      <li key={h.day} className={`flex justify-between py-2 ${h.day === today ? 'font-bold text-melon' : ''}`}>
                        <span>{h.day}</span><span>{h.open && h.close ? `${h.open} – ${h.close}` : 'To be confirmed'}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-3 text-sm leading-relaxed text-ink/65">{HOURS_NOTE}</p>
                <p className="mt-4 border-t border-ink/10 pt-4 text-sm text-ink/65"><b className="text-forest">Dine-in · Takeaway · Home Delivery</b><br />Average spend {BRAND.priceRange}.</p>
              </div>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  )
}
