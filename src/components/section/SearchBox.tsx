import { SearchIcon } from '../icons.tsx'

type SearchBoxProps = {
  value: string
  onChange: (value: string) => void
  placeholder: string
  className?: string
}

export default function SearchBox({ value, onChange, placeholder, className = '' }: SearchBoxProps) {
  return (
    <label className={`relative block ${className}`}>
      <span className="sr-only">{placeholder}</span>
      <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2 text-fg-muted" />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="min-h-11 w-full rounded-xl border border-line-strong bg-panel py-2 pr-3 pl-10 text-fg placeholder:text-fg-muted focus:border-accent focus:outline-none"
      />
    </label>
  )
}
