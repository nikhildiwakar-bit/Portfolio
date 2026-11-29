import { MessageCircle, Navigation, Phone, Send } from 'lucide-react'
import { useState } from 'react'
import { BRAND, LINKS } from '../data/content'
import { Eyebrow, Reveal, SplitHeading, Wave } from './Reveal'

export default function Contact() {
  const [name, setName] = useState('')
  const [text, setText] = useState('')
  const msg = `Hello Shakers 'n' Juicers! ${text || 'I have a question.'}${name ? `\n— ${name}` : ''}`

  const card = 'group flex items-center gap-4 rounded-3xl glass p-5 transition-colors hover:bg-white/15'
  return (
    <section id="contact" className="section-pad relative overflow-hidden bg-forest-950 text-coconut" aria-labelledby="contact-title">
      <div className="absolute -right-20 top-0 h-96 w-96 rounded-full bg-melon/20 blur-[120px]" />
      <div className="container-x relative grid gap-12 lg:grid-cols-2">
        <div>
          <Reveal><Eyebrow dark>Contact</Eyebrow></Reveal>
          <SplitHeading id="contact-title" text="Craving *Something* Cool?" className="mt-5 text-4xl font-extrabold leading-[1.05] sm:text-6xl" />
          <Reveal delay={0.1}><p className="mt-5 max-w-md text-coconut/70">Call us, message us on WhatsApp for takeaway or home delivery, or drop by on VIP Road, Vesu.</p></Reveal>
          <div className="mt-8 space-y-3">
            <a href={LINKS.tel} className={card}><span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-orange to-melon"><Phone size={20} /></span><span><b className="block font-display text-lg">Call us</b><span className="text-sm text-coconut/70">{BRAND.phoneDisplay}</span></span></a>
            <a href={LINKS.whatsapp("Hello Shakers 'n' Juicers!")} target="_blank" rel="noopener noreferrer" className={card}><span className="grid h-12 w-12 place-items-center rounded-2xl bg-lime-600"><MessageCircle size={20} /></span><span><b className="block font-display text-lg">WhatsApp</b><span className="text-sm text-coconut/70">Orders for takeaway & delivery</span></span></a>
            <a href={LINKS.directions} target="_blank" rel="noopener noreferrer" className={card}><span className="grid h-12 w-12 place-items-center rounded-2xl bg-mango text-forest-900"><Navigation size={20} /></span><span><b className="block font-display text-lg">Directions</b><span className="text-sm text-coconut/70">Times Corner, VIP Road, Vesu</span></span></a>
          </div>
        </div>
        <Reveal delay={0.15}>
          <form onSubmit={(e) => { e.preventDefault(); window.open(LINKS.whatsapp(msg), '_blank', 'noopener') }} className="glass rounded-[32px] p-7 sm:p-9">
            <h3 className="font-display text-2xl font-extrabold">Send us a message</h3>
            <p className="mt-1 text-sm text-coconut/60">Opens WhatsApp with your message ready to send.</p>
            <label className="mt-6 block text-sm font-semibold" htmlFor="c-name">Your name</label>
            <input id="c-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className="mt-2 w-full rounded-2xl border border-white/15 bg-white/10 px-4 py-3.5 text-coconut placeholder:text-coconut/40 focus:border-mango focus:outline-none" placeholder="Name" />
            <label className="mt-4 block text-sm font-semibold" htmlFor="c-msg">Message</label>
            <textarea id="c-msg" required value={text} onChange={(e) => setText(e.target.value)} rows={4} className="mt-2 w-full resize-none rounded-2xl border border-white/15 bg-white/10 px-4 py-3.5 text-coconut placeholder:text-coconut/40 focus:border-mango focus:outline-none" placeholder="Tell us what you’d like…" />
            <button type="submit" className="btn btn-primary mt-6 w-full"><Send size={16} /> Send on WhatsApp</button>
          </form>
        </Reveal>
      </div>
      <Wave fill="#041A14" className="hidden" />
    </section>
  )
}
