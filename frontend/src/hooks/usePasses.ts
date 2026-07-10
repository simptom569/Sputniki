import { useState, useEffect } from "react"
import { API_BASE } from "@/lib/constants"
import { makeHeaders } from "./useSession"

export interface PassEntry {
  aos: string             // ISO datetime UTC — acquisition of signal (rise)
  los: string             // ISO datetime UTC — loss of signal (set)
  max_elevation: number   // degrees
  rise_az?: number
  set_az?: number
  duration?: number
}

export interface SatPassResult {
  norad_id: number | string
  name?: string
  passes: PassEntry[]
}

export function usePasses(params: {
  lat: number
  lon: number
  noradId?: string | null
  sessionOnly: boolean
  sessionId: string | null
} | null) {
  const [data, setData] = useState<SatPassResult[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!params) { setData(null); setError(null); return }

    const { lat, lon, noradId, sessionOnly, sessionId } = params
    let cancelled = false
    setLoading(true)
    setData(null)
    setError(null)

    const q = new URLSearchParams({
      lat: lat.toFixed(6),
      lon: lon.toFixed(6),
    })
    if (noradId) q.set("norad_id", noradId)
    if (sessionOnly) q.set("session", "true")

    fetch(`${API_BASE}/passes?${q}`, {
      headers: makeHeaders(sessionId),
      credentials: "include",
    })
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then((json: SatPassResult[]) => {
        if (cancelled) return
        setData(json)
      })
      .catch(e => { if (!cancelled) setError(String(e)) })
      .finally(() => { if (!cancelled) setLoading(false) })

    return () => { cancelled = true }
  }, [params?.lat, params?.lon, params?.noradId, params?.sessionOnly, params?.sessionId])

  return { data, loading, error }
}
