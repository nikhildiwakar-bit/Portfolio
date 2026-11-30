import { ExternalLink, Instagram, MessageCircle, Navigation, Phone, Send } from 'lucide-react'
import { useState } from 'react'
import { BRAND, LINKS } from '../data/content'
import { Eyebrow, Reveal, SplitHeading } from './Reveal'

export default function Contact() {
  const [name, setName] = useState('')
  const [text, setText] = useState('')
  const msg = `Hello Shakers 'n' Juicers! ${text || 'I have a question.'}${name ? `\n— ${name}` : ''}`
  const card = 'group flex items-center gap-4 rounded-2xl border border-white/12 bg-white/5 p-5 transition-colors hover:bg-white/10'
  const ico = 'grid h-12 w-12 shrink-0 place-items-center rounded-full'
  return (
    <section id="contact" className="section-pad bg-forest text-coconut" aria-labelledby="contact-title">
      <div className="container-x grid gap-12 lg:grid-cols-2">
        <div>
          <Reveal><Eyebrow dark>Contact</Eyebrow></Reveal>
          <SplitHeading id="contact-title" text="Craving something *cool?*" accent="italic text-mango" className="mt-4 text-4xl font-semibold leading-[1.05] sm:text-6xl" />
          <Reveal delay={0.1}><p className="mt-5 max-w-md text-coconut/70">Call us, message us on WhatsApp for takeaway or home delivery, or drop by on VIP Road, Vesu.</p></Reveal>
          <div className="mt-8 space-y-3">
            <a href={LINKS.tel} className={card}><span className={`${ico} bg-melon`}><Phone size={20} /></span><span><b className="block font-display text-lg font-semibold">Call us</b><span className="text-sm text-coconut/70">{BRAND.phoneDisplay}</span></span></a>
            <a href={LINKS.whatsapp("Hello Shakers 'n' Juicers!")} target="_blank" rel="noopener noreferrer" className={card}><span className={`${ico} bg-lime-600`}><MessageCircle size={20} /></span><span><b className="block font-display text-lg font-semibold">WhatsApp</b><span className="text-sm text-coconut/70">Orders for takeaway &amp; delivery</span></span></a>
            <a href={LINKS.directions} target="_blank" rel="noopener noreferrer" className={card}><span className={`${ico} bg-mango text-ink`}><Navigation size={20} /></span><span><b className="block font-display text-lg font-semibold">Directions</b><span className="text-sm text-coconut/70">Times Corner, VIP Road, Vesu</span></span></a>
            <a href={BRAND.zomatoUrl} target="_blank" rel="noopener noreferrer" className={card}><span className={`${ico} bg-melon`}><ExternalLink size={20} /></span><span><b className="block font-display text-lg font-semibold">Zomato</b><span className="text-sm text-coconut/70">View us on Zomato</span></span></a>
            <a href={BRAND.instagramUrl} target="_blank" rel="noopener noreferrer" className={card}><span className={`${ico} bg-white/15`}><Instagram size={20} /></span><span><b className="block font-display text-lg font-semibold">Instagram</b><span className="text-sm text-coconut/70">@{BRAND.instagramHandle}</span></span></a>
          </div>
        </div>
        <Reveal delay={0.12}>
          <form onSubmit={(e) => { e.preventDefault(); window.open(LINKS.whatsapp(msg), '_blank', 'noopener') }} className="rounded-[24px] bg-coconut p-7 text-ink sm:p-9">
            <h3 className="font-display text-2xl font-semibold text-forest">Send us a message</h3>
            <p className="mt-1 text-sm text-ink/60">Opens WhatsApp with your message ready to send.</p>
            <label className="mt-6 block text-sm font-semibold" htmlFor="c-name">Your name</label>
            <input id="c-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-4 py-3.5 placeholder:text-ink/35 focus:border-melon focus:outline-none" placeholder="Name" />
            <label className="mt-4 block text-sm font-semibold" htmlFor="c-msg">Message</label>
            <textarea id="c-msg" required value={text} onChange={(e) => setText(e.target.value)} rows={4} className="mt-2 w-full resize-none rounded-xl border border-ink/15 bg-white px-4 py-3.5 placeholder:text-ink/35 focus:border-melon focus:outline-none" placeholder="Tell us what you’d like…" />
            <button type="submit" className="btn btn-primary mt-6 w-full"><Send size={16} /> Send on WhatsApp</button>
          </form>
        </Reveal>
      </div>
    </section>
  )
}
