import { MotionConfig } from 'framer-motion'
import { CartProvider } from './context/CartContext'
import Navbar from './components/Navbar'
import Hero from './components/Hero'
import FeaturedCoffee from './components/FeaturedCoffee'
import OurStory from './components/OurStory'
import Experience from './components/Experience'
import Menu from './components/Menu'
import SpecialOffer from './components/SpecialOffer'
import Testimonials from './components/Testimonials'
import Contact from './components/Contact'
import Footer from './components/Footer'
import CartDrawer from './components/CartDrawer'
import Toast from './components/Toast'

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <CartProvider>
        <Navbar />
        <main>
          <Hero />
          <FeaturedCoffee />
          <OurStory />
          <Experience />
          <Menu />
          <SpecialOffer />
          <Testimonials />
          <Contact />
        </main>
        <Footer />
        <CartDrawer />
        <Toast />
      </CartProvider>
    </MotionConfig>
  )
}
