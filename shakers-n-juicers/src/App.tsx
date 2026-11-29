import { AnimatePresence } from 'framer-motion'
import { useCallback, useEffect, useState } from 'react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import About from './components/About'
import Contact from './components/Contact'
import Cursor from './components/Cursor'
import Footer from './components/Footer'
import Gallery from './components/Gallery'
import Hero from './components/Hero'
import Loader from './components/Loader'
import Marquee from './components/Marquee'
import Menu from './components/Menu'
import Navbar from './components/Navbar'
import OrderDrawer from './components/OrderDrawer'
import Location from './components/Location'
import Reviews from './components/Reviews'
import Signature from './components/Signature'
import { OrderProvider } from './hooks/useOrder'
import { initSmoothScroll, scrollToId } from './lib/scroll'
import { prefersReducedMotion } from './lib/utils'

export default function App() {
  const [ready, setReady] = useState(false)
  const done = useCallback(() => setReady(true), [])

  useEffect(() => {
    const off = initSmoothScroll(!prefersReducedMotion() && window.matchMedia('(pointer: fine)').matches)
    return off
  }, [])
  useEffect(() => {
    if (!ready) return
    ScrollTrigger.refresh()
    const h = location.hash.slice(1)
    if (h) setTimeout(() => scrollToId(h), 300)
  }, [ready])

  return (
    <OrderProvider>
      <a href="#menu" className="sr-only-focusable fixed left-4 top-4 z-[300] rounded-full bg-mango px-4 py-2 font-bold text-forest-900">Skip to menu</a>
      <AnimatePresence>{!ready && <Loader onDone={done} />}</AnimatePresence>
      <Cursor />
      <Navbar />
      <main>
        <Hero ready={ready} />
        <Marquee />
        <Menu />
        <Signature />
        <About />
        <Gallery />
        <Reviews />
        <Location />
        <Contact />
      </main>
      <Footer />
      <OrderDrawer />
    </OrderProvider>
  )
}
