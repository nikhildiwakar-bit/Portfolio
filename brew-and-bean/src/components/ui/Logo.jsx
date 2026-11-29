export function BeanMark({ className = 'h-8 w-8' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <ellipse cx="16" cy="16" rx="8" ry="12" fill="currentColor" transform="rotate(28 16 16)" />
      <path d="M12.5 5.5c5 5-3 10.500 3 21" stroke="#1a0f0a" strokeWidth="2" fill="none" strokeLinecap="round" transform="rotate(28 16 16) translate(1 0)" />
    </svg>
  )
}

export default function Logo({ light = true, className = '' }) {
  return (
    <a href="#home" className={`flex items-center gap-2.5 ${className}`} aria-label="Brew & Bean — home">
      <BeanMark className="h-7 w-7 text-caramel" />
      <span className={`font-serif text-xl font-semibold tracking-[0.18em] ${light ? 'text-cream' : 'text-espresso'}`}>
        BREW <span className="text-caramel">&amp;</span> BEAN
      </span>
    </a>
  )
}
