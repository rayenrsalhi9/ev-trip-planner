import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { searchPlaces } from '../lib/places'
import type { Place } from '../lib/types'

interface PlacePickerProps {
  label: string
  places: Place[]
  value: Place | null
  onChange: (place: Place | null) => void
}

export default function PlacePicker({ label, places, value, onChange }: PlacePickerProps) {
  const id = useId()
  const listId = `${id}-listbox`
  const listRef = useRef<HTMLUListElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(-1)

  const results = useMemo(
    () => (open ? searchPlaces(places, query, 40) : []),
    [open, places, query],
  )

  useEffect(() => {
    if (activeIndex < 0) return
    listRef.current
      ?.querySelector(`[id="${id}-option-${activeIndex}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex, id])

  const openList = () => {
    setOpen(true)
    setQuery('')
    setActiveIndex(0)
  }

  const close = () => {
    setOpen(false)
    setQuery('')
    setActiveIndex(-1)
  }

  const select = (place: Place) => {
    onChange(place)
    close()
  }

  const clear = () => {
    onChange(null)
    setQuery('')
    setActiveIndex(-1)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (!open) openList()
      else setActiveIndex((index) => Math.min(index + 1, results.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) openList()
      else setActiveIndex((index) => Math.max(index - 1, 0))
    } else if (event.key === 'Enter') {
      if (open && activeIndex >= 0 && results[activeIndex]) {
        event.preventDefault()
        select(results[activeIndex])
      }
    } else if (event.key === 'Escape') {
      if (open) {
        event.preventDefault()
        close()
      }
    } else if (event.key === 'Tab') {
      close()
    }
  }

  return (
    <div className="relative">
      <label htmlFor={`${id}-input`} className="block text-sm font-medium text-ink">
        {label}
      </label>
      <input
        id={`${id}-input`}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={
          open && results[activeIndex] ? `${id}-option-${activeIndex}` : undefined
        }
        autoComplete="off"
        value={open ? query : (value?.name ?? '')}
        onFocus={openList}
        onChange={(event) => {
          // A closed input displays value.name; any edit starts a fresh query.
          const next =
            !open && value
              ? event.nativeEvent instanceof InputEvent
                ? (event.nativeEvent.data ?? '')
                : ''
              : event.target.value
          setQuery(next)
          setOpen(true)
          setActiveIndex(0)
        }}
        onKeyDown={handleKeyDown}
        onBlur={close}
        className="mt-1 h-11 w-full rounded-lg border border-control-edge bg-white pl-3 pr-10 text-[15px] text-ink focus:border-action"
      />
      {value && (
        <button
          type="button"
          aria-label="Effacer"
          onMouseDown={(event) => event.preventDefault()}
          onClick={clear}
          className="absolute bottom-0 right-1 flex h-11 w-9 items-center justify-center text-lg text-body/60 hover:text-ink"
        >
          ×
        </button>
      )}
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          ref={listRef}
          onMouseDown={(event) => event.preventDefault()}
          className="absolute z-50 mt-1 max-h-[280px] w-full overflow-y-auto rounded-xl border border-rule bg-white py-1 shadow-lift"
        >
          {results.length === 0 && (
            <li className="px-3 py-2 text-sm text-body/70">Aucun lieu trouvé.</li>
          )}
          {results.map((place, index) => (
            <Fragment key={place.id}>
              {(index === 0 || results[index - 1].governorate !== place.governorate) && (
                <li
                  role="presentation"
                  className="px-3 pb-1 pt-2 text-xs font-medium uppercase tracking-[0.1em] text-body/60"
                >
                  {place.governorate}
                </li>
              )}
              <li
                id={`${id}-option-${index}`}
                role="option"
                aria-selected={value?.id === place.id}
                onClick={() => select(place)}
                className={`cursor-pointer px-3 py-2 ${
                  index === activeIndex ? 'bg-[#eff7ff]' : ''
                }`}
              >
                <span className="block text-[15px] font-medium text-ink">{place.name}</span>
                <span className="block text-[13px] text-body/70">{place.nameAr}</span>
                <span className="block text-xs text-body/60">{place.governorate}</span>
              </li>
            </Fragment>
          ))}
        </ul>
      )}
    </div>
  )
}
