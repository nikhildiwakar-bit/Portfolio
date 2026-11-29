import { MotionConfig } from 'framer-motion'
import { CartProvider } from './context/CartContext'
import Loader from './components/Loader'
import Navbar from './components/Navbar'
import Hero from './components/Hero'
import FeaturedCoffee from './components/FeaturedCoffee'
import OurStory from './components/OurStory'
import BeansJourney from './components/BeansJourney'
import Signature3D from './components/Signature3D'
import Process from './components/Process'
import Experience from './components/Experience'
import Menu from './components/Menu'
import SpecialOffer from './components/SpecialOffer'
import Testimonials from './components/Testimonials'
import Contact from './components/Contact'
import Footer from './components/Footer'
import CartDrawer from './components/CartDrawer'
import CheckoutModal from './components/CheckoutModal'
import Toast from './components/Toast'

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <CartProvider>
        <Loader />
        <Navbar />
        <main>
          <Hero />
          <FeaturedCoffee />
          <OurStory />
          <BeansJourney />
          <Signature3D />
          <Process />
          <Experience />
          <Menu />
          <SpecialOffer />
          <Testimonials />
          <Contact />
        </main>
        <Footer />
        <CartDrawer />
        <CheckoutModal />
        <Toast />
      </CartProvider>
    </MotionConfig>
  )
}
