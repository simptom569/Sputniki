import { useState, useEffect } from "react"
import { API_BASE } from "@/lib/constants"
import { makeHeaders } from "@/hooks/useSession"
import type { CatalogEntry } from "@/types/satellite"

export function useCatalog(
  noradId: number | null,
  sessionOnly = false,
  sessionId: string | null = null,
) {
  const [data, setData] = useState<CatalogEntry | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (noradId === null) { setData(null); return }
    let cancelled = false
    setLoading(true)
    setData(null)

    const headers = makeHeaders(sessionId)

    const url = sessionOnly
      ? `${API_BASE}/catalog/${noradId}?session=true`
      : `${API_BASE}/catalog/${noradId}`

    fetch(url, { headers, credentials: "include" })
      .then(r => {
        if (!r.ok) return null
        return r.json()
      })
      .then(json => { if (!cancelled) setData(json) })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false) })

    return () => { cancelled = true }
  }, [noradId, sessionOnly, sessionId])

  return { data, loading }
}
