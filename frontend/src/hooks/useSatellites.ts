import { useState, useEffect } from "react"
import * as satellite from "satellite.js"
import { API_BASE } from "@/lib/constants"
import type { SatelliteData, ParsedSat } from "@/types/satellite"

export function useSatellites() {
  const [satellites, setSatellites] = useState<ParsedSat[]>([])
  const [loading, setLoading] = useState(true)
  const [total, setTotal] = useState(0)

  useEffect(() => {
    let cancelled = false

    async function fetchAll() {
      setLoading(true)
      try {
        const headers = { "tuna-skip-browser-warning": "1" }
        const PAGE = 500

        const firstRes = await fetch(`${API_BASE}/satellites?limit=${PAGE}&offset=0`, { headers })
        const firstJson = await firstRes.json()
        if (cancelled) return

        const total: number = firstJson.total
        setTotal(total)

        const allItems: SatelliteData[] = [...firstJson.items]

        const pageCount = Math.ceil(total / PAGE)
        if (pageCount > 1) {
          const requests = Array.from({ length: pageCount - 1 }, (_, i) =>
            fetch(`${API_BASE}/satellites?limit=${PAGE}&offset=${(i + 1) * PAGE}`, { headers })
              .then(r => r.json())
              .then(j => j.items as SatelliteData[])
          )
          const pages = await Promise.all(requests)
          if (cancelled) return
          for (const page of pages) allItems.push(...page)
        }

        const parsed: ParsedSat[] = []
        for (const sat of allItems) {
          try {
            const satrec = satellite.twoline2satrec(sat.TLE_LINE1, sat.TLE_LINE2)
            parsed.push({ id: sat.NORAD_CAT_ID, name: sat.OBJECT_NAME, satrec })
          } catch {
            // skip malformed TLE
          }
        }

        setSatellites(parsed)
      } catch (err) {
        console.error("Failed to fetch satellites", err)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    fetchAll()
    return () => { cancelled = true }
  }, [])

  return { satellites, loading, total }
}
