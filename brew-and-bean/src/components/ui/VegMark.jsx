/** The green "pure veg" mark used on Indian menus. */
export default function VegMark({ className = '' }) {
  return (
    <span role="img" aria-label="Vegetarian" title="Vegetarian" className={`inline-grid h-4 w-4 shrink-0 place-items-center border border-green-600 ${className}`}>
      <span className="h-2 w-2 rounded-full bg-green-600" />
    </span>
  )
}
