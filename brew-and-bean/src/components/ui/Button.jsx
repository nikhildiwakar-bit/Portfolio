const variants = {
  primary: 'bg-caramel text-ink hover:bg-caramel-400',
  dark: 'bg-espresso text-cream hover:bg-espresso-700',
  outline: 'border border-cream/40 text-cream hover:bg-cream hover:text-espresso',
  outlineDark: 'border border-espresso/40 text-espresso hover:bg-espresso hover:text-cream',
}

export default function Button({ variant = 'primary', href, className = '', children, ...rest }) {
  const cls = `group inline-flex items-center justify-center gap-2 rounded-sm px-7 py-4 text-xs font-medium uppercase tracking-[0.16em] transition-colors duration-300 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]} ${className}`
  return href ? (
    <a href={href} className={cls} {...rest}>{children}</a>
  ) : (
    <button type="button" className={cls} {...rest}>{children}</button>
  )
}
