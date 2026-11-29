import { AnimatePresence, motion } from 'framer-motion'
import { Minus, Phone, Plus, Send, Trash2, X } from 'lucide-react'
import { useEffect } from 'react'
import { LINKS } from '../data/content'
import { useOrder } from '../hooks/useOrder'
import { lockScroll } from '../lib/scroll'

export default function OrderDrawer() {
  const { lines, open, setOpen, change, clear, count, toast } = useOrder()
  useEffect(() => {
    lockScroll(open)
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', k)
    return () => { window.removeEventListener('keydown', k); lockScroll(false) }
  }, [open, setOpen])

  const msg = `Hello Shakers 'n' Juicers! I'd like to order:\n${lines.map((l) => `• ${l.name} × ${l.qty}`).join('\n')}\n\nPlease confirm prices and dine-in / takeaway / delivery.`

  return (
    <>
      <AnimatePresence>
        {open && (
          <>
            <motion.div className="fixed inset-0 z-[90] bg-forest-950/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.aside role="dialog" aria-modal="true" aria-label="Your order list" className="fixed inset-y-0 right-0 z-[91] flex w-full max-w-md flex-col bg-coconut shadow-2xl" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', stiffness: 260, damping: 32 }}>
              <div className="flex items-center justify-between border-b border-forest-900/10 p-5">
                <h2 className="font-display text-2xl font-extrabold">Your Order List <span className="text-orange">({count})</span></h2>
                <button onClick={() => setOpen(false)} className="grid h-10 w-10 place-items-center rounded-full hover:bg-forest-900/5" aria-label="Close order list"><X size={20} /></button>
              </div>
              <div className="flex-1 overflow-y-auto p-5">
                {lines.length === 0 ? (
                  <p className="mt-16 text-center text-forest-900/60">Nothing here yet.<br />Add a drink from the menu.</p>
                ) : (
                  <ul className="space-y-3">
                    <AnimatePresence initial={false}>
                      {lines.map((l) => (
                        <motion.li key={l.id} layout initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm">
                          <span className="font-semibold">{l.name}</span>
                          <span className="flex items-center gap-2">
                            <button onClick={() => change(l.id, -1)} className="grid h-8 w-8 place-items-center rounded-full bg-forest-900/5 hover:bg-orange hover:text-white" aria-label={`Decrease ${l.name}`}><Minus size={14} /></button>
                            <span className="w-5 text-center font-bold" aria-live="polite">{l.qty}</span>
                            <button onClick={() => change(l.id, 1)} className="grid h-8 w-8 place-items-center rounded-full bg-forest-900/5 hover:bg-orange hover:text-white" aria-label={`Increase ${l.name}`}><Plus size={14} /></button>
                          </span>
                        </motion.li>
                      ))}
                    </AnimatePresence>
                  </ul>
                )}
              </div>
              {lines.length > 0 && (
                <div className="space-y-3 border-t border-forest-900/10 p-5">
                  <p className="text-xs text-forest-900/55">Prices are confirmed by the shop when you send your list.</p>
                  <a href={LINKS.whatsapp(msg)} target="_blank" rel="noopener noreferrer" className="btn btn-primary w-full"><Send size={16} /> Send order on WhatsApp</a>
                  <div className="flex gap-3">
                    <a href={LINKS.tel} className="btn btn-outline flex-1"><Phone size={16} /> Call to order</a>
                    <button onClick={clear} className="btn btn-outline flex-1"><Trash2 size={16} /> Clear</button>
                  </div>
                </div>
              )}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {toast && (
          <motion.div className="fixed bottom-6 left-1/2 z-[95] -translate-x-1/2 rounded-full bg-forest-900 px-5 py-3 text-sm font-semibold text-coconut shadow-2xl" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} role="status">
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
