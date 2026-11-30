import { useState } from 'react'
import { ArrowRight, ArrowUp } from 'lucide-react'
import Logo from './ui/Logo'
import { SocialLinks } from './ui/Social'
import { cafe, hours, navLinks } from '../data/content'
import { useCart } from '../context/CartContext'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function Newsletter() {
  const { notify } = useCart()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const submit = (e) => {
    e.preventDefault()
    const value = email.trim()
    if (!value) return setError('Please enter your email address.')
    if (!EMAIL_RE.test(value)) return setError('That doesn’t look like a valid email address.')
    setError('')
    setDone(true)
    setEmail('')
    notify('You’re on the list. Thanks for signing up.')
  }

  if (done) {
    return (
      <div className="rounded-md border border-caramel/30 bg-caramel/10 p-5 text-sm text-cream/90" role="status">
        <p className="font-serif text-lg text-caramel-400">You’re on the list</p>
        <p className="mt-1">We’ll only write when there’s something worth saying.</p>
        <button type="button" onClick={() => setDone(false)} className="mt-3 text-xs underline underline-offset-2 hover:text-caramel">Use another email</button>
      </div>
    )
  }

  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor="newsletter" className="sr-only">Email address</label>
      <div className={`flex items-center rounded-sm border bg-cream/5 p-1.5 transition-colors focus-within:border-caramel ${error ? 'border-red-400' : 'border-cream/20'}`}>
        <input
          id="newsletter"
          type="email"
          value={email}
          onChange={(e) => { setEmail(e.target.value); setError('') }}
          placeholder="you@example.com"
          autoComplete="email"
          aria-invalid={!!error}
          aria-describedby={error ? 'newsletter-error' : undefined}
          className="min-w-0 flex-1 bg-transparent px-4 text-sm text-cream outline-none placeholder:text-cream/40"
        />
        <button type="submit" aria-label="Subscribe" className="group flex h-11 shrink-0 items-center gap-2 rounded-sm bg-caramel px-5 text-xs font-medium uppercase tracking-[0.14em] text-ink transition hover:bg-caramel-400 active:scale-95">
          Subscribe <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </button>
      </div>
      {error && <p id="newsletter-error" role="alert" className="mt-2 pl-4 text-xs text-red-300">{error}</p>}
    </form>
  )
}

export default function Footer() {
  return (
    <footer className="bg-ink pt-20 text-cream">
      <div className="container-x grid grid-cols-1 gap-12 pb-14 md:grid-cols-12">
        <div className="md:col-span-3">
          <Logo />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-cream/60">Roasters and coffee bar in Indiranagar, Bengaluru. Small-batch coffee, roasted twice a week.</p>
          <div className="mt-7"><SocialLinks /></div>
        </div>
        <nav aria-label="Footer" className="md:col-span-2">
          <h3 className="font-serif text-lg">Explore</h3>
          <ul className="mt-5 space-y-3 text-sm text-cream/65">
            {navLinks.map((l) => <li key={l.href}><a href={l.href} className="transition hover:text-caramel">{l.label}</a></li>)}
          </ul>
        </nav>
        <div className="md:col-span-3">
          <h3 className="font-serif text-lg">Visit</h3>
          <address className="mt-5 text-sm not-italic leading-relaxed text-cream/65">
            {cafe.address[0]}<br />{cafe.address[1]}
          </address>
          <ul className="mt-4 space-y-1.5 text-sm text-cream/65">
            {hours.map((h) => (
              <li key={h.days}><span className="text-cream/45">{h.days}</span><br />{h.time}</li>
            ))}
          </ul>
          <p className="mt-4 space-y-1 text-sm text-cream/65">
            <a href={cafe.phoneHref} className="block transition hover:text-caramel">{cafe.phone}</a>
            <a href={`mailto:${cafe.email}`} className="block transition hover:text-caramel">{cafe.email}</a>
          </p>
        </div>
        <div className="md:col-span-4">
          <h3 className="font-serif text-lg">Occasional email</h3>
          <p className="mb-5 mt-3 text-sm text-cream/60">New roasts and the odd offer. Never more than twice a month.</p>
          <Newsletter />
        </div>
      </div>
      <div className="border-t border-cream/10">
        <div className="container-x flex flex-col items-center justify-between gap-4 py-6 text-xs text-cream/45 sm:flex-row">
          <p>© {new Date().getFullYear()} Brew &amp; Bean Coffee Co. All rights reserved.</p>
          <a href="#home" className="flex items-center gap-2 transition hover:text-caramel">Back to top <ArrowUp className="h-3.5 w-3.5" /></a>
        </div>
      </div>
    </footer>
  )
}
