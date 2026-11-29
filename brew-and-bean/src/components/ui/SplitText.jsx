import { motion } from 'framer-motion'

/** Word-by-word masked headline reveal. Wrap words in *asterisks* for the italic caramel accent. */
export default function SplitText({ text, as = 'h1', className = '', delay = 0, stagger = 0.07, inView = false }) {
  const Tag = motion[as]
  const words = text.split(' ')
  const plain = text.replace(/\*/g, '')
  const trigger = inView ? { whileInView: 'show', viewport: { once: true, margin: '-80px' } } : { animate: 'show' }

  return (
    <Tag aria-label={plain} initial="hidden" {...trigger} transition={{ staggerChildren: stagger, delayChildren: delay }} className={className}>
      {words.map((w, i) => {
        const accent = w.startsWith('*')
        const clean = w.replace(/\*/g, '')
        return (
          <span key={i} aria-hidden="true" className="inline-block overflow-hidden pb-[0.12em] align-bottom">
            <motion.span
              variants={{ hidden: { y: '110%', rotate: 4 }, show: { y: 0, rotate: 0 } }}
              transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
              className={`inline-block origin-bottom-left ${accent ? 'italic text-caramel' : ''}`}
            >
              {clean}
              {i < words.length - 1 ? ' ' : ''}
            </motion.span>
          </span>
        )
      })}
    </Tag>
  )
}
