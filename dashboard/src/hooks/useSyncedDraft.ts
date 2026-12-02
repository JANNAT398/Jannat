import { useEffect, useRef, useState } from 'react'

/**
 * Local editable copy of store data that resets whenever the source data
 * actually changes (e.g. after a backend refresh), without clobbering edits
 * on unrelated re-renders.
 */
export function useSyncedDraft<T>(source: T) {
  const [draft, setDraft] = useState<T>(source)
  const lastKey = useRef(JSON.stringify(source))

  useEffect(() => {
    const key = JSON.stringify(source)
    if (key !== lastKey.current) {
      lastKey.current = key
      setDraft(source)
    }
  }, [source])

  return [draft, setDraft] as const
}
