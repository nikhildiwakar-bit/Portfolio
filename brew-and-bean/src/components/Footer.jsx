import { useState } from 'react'
import { ArrowRight, ArrowUp } from 'lucide-react'
import Logo from './ui/Logo'
import { SocialLinks } from './ui/Social'
import { navLinks } from '../data/content'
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
    notify('Welcome to the Brew & Bean list — check your inbox soon.')
  }

  if (done) {
    return (
      <div className="rounded-2xl border border-caramel/30 bg-caramel/10 p-5 text-sm text-cream/90" role="status">
        <p className="font-serif text-lg text-caramel-400">You’re on the list ☕</p>
        <p className="mt-1">Thanks for subscribing. Expect roasting notes and early offers.</p>
        <button type="button" onClick={() => setDone(false)} className="mt-3 text-xs underline underline-offset-2 hover:text-caramel">Use another email</button>
      </div>
    )
  }

  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor="newsletter" className="sr-only">Email address</label>
      <div className={`flex items-center rounded-full border bg-cream/5 p-1.5 transition-colors focus-within:border-caramel ${error ? 'border-red-400' : 'border-cream/20'}`}>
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
        <button type="submit" aria-label="Subscribe" className="group flex h-11 shrink-0 items-center gap-2 rounded-full bg-caramel px-5 text-sm font-medium text-ink transition hover:bg-caramel-400 active:scale-95">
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
        <div className="md:col-span-5">
          <Logo />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-cream/60">Small-batch specialty coffee, roasted fresh and poured with care. A better day begins here.</p>
          <div className="mt-7"><SocialLinks /></div>
        </div>
        <nav aria-label="Footer" className="md:col-span-3">
          <h3 className="font-serif text-lg">Explore</h3>
          <ul className="mt-5 space-y-3 text-sm text-cream/65">
            {navLinks.map((l) => <li key={l.href}><a href={l.href} className="transition hover:text-caramel">{l.label}</a></li>)}
          </ul>
        </nav>
        <div className="md:col-span-4">
          <h3 className="font-serif text-lg">Join the newsletter</h3>
          <p className="mb-5 mt-3 text-sm text-cream/60">Roasting notes, new arrivals and a little something on your birthday.</p>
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
