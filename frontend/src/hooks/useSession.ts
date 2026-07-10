import { useState, useEffect, useCallback } from "react"
import * as satellite from "satellite.js"
import { API_BASE } from "@/lib/constants"
import type { ParsedSat } from "@/types/satellite"

const LS_KEY = "sputniki_session_id"

export function getStoredSessionId(): string | null {
  try {
    const ls = localStorage.getItem(LS_KEY)
    if (ls) return ls
  } catch { /* ignore */ }
  return null
}

function storeSessionId(id: string) {
  try { localStorage.setItem(LS_KEY, id) } catch { /* ignore */ }
}

function clearStoredSessionId() {
  try { localStorage.removeItem(LS_KEY) } catch { /* ignore */ }
}

interface UploadResult {
  session_id?: string
  count: number
  satellites: { OBJECT_NAME: string; NORAD_CAT_ID: string; TLE_LINE1: string; TLE_LINE2: string }[]
}

function parseUploadResult(result: UploadResult): ParsedSat[] {
  const parsed: ParsedSat[] = []
  for (const sat of result.satellites) {
    try {
      const satrec = satellite.twoline2satrec(sat.TLE_LINE1, sat.TLE_LINE2)
      parsed.push({ id: Number(sat.NORAD_CAT_ID), name: sat.OBJECT_NAME, satrec })
    } catch { /* skip malformed */ }
  }
  return parsed
}

// Base headers for all API requests
export function makeHeaders(_sessionId?: string | null): Record<string, string> {
  return {}
}


export function useSession() {
  const [sessionId, setSessionId] = useState<string | null>(() => getStoredSessionId())
  const [sessionSats, setSessionSats] = useState<ParsedSat[]>([])
  const [loadingSession, setLoadingSession] = useState(false)

  // On mount: if session_id stored locally, fetch session satellites
  useEffect(() => {
    const sid = getStoredSessionId()
    if (!sid) return
    setSessionId(sid)
    setLoadingSession(true)
    // Vite proxy injects X-Session-Id as Cookie: session_id=... before forwarding to backend
    fetch(`${API_BASE}/satellites/session`, {
      headers: makeHeaders(sid),
      credentials: "include",
    })
      .then(r => {
        if (!r.ok) {
          clearStoredSessionId()
          setSessionId(null)
          return null
        }
        return r.json()
      })
      .then(json => {
        if (!json) return
        const items: { OBJECT_NAME: string; NORAD_CAT_ID: string; TLE_LINE1: string; TLE_LINE2: string }[] =
          Array.isArray(json) ? json : (json.items ?? json.satellites ?? [])
        const parsed: ParsedSat[] = []
        for (const sat of items) {
          try {
            const satrec = satellite.twoline2satrec(sat.TLE_LINE1, sat.TLE_LINE2)
            parsed.push({ id: Number(sat.NORAD_CAT_ID), name: sat.OBJECT_NAME, satrec })
          } catch { /* skip */ }
        }
        setSessionSats(parsed)
      })
      .catch(() => {})
      .finally(() => setLoadingSession(false))
  }, [])

  const uploadFile = useCallback(async (file: File): Promise<{ count: number; error?: string }> => {
    const form = new FormData()
    form.append("file", file)
    try {
      const sid = getStoredSessionId()
      const res = await fetch(`${API_BASE}/satellites/upload`, {
        method: "POST",
        headers: makeHeaders(sid),
        credentials: "include",
        body: form,
      })
      if (!res.ok) return { count: 0, error: `Ошибка ${res.status}` }
      const json: UploadResult = await res.json()
      const newSid = json.session_id ?? getStoredSessionId()
      if (newSid) { storeSessionId(newSid); setSessionId(newSid) }
      setSessionSats(parseUploadResult(json))
      return { count: json.count }
    } catch (e) {
      return { count: 0, error: String(e) }
    }
  }, [])

  const uploadText = useCallback(async (text: string): Promise<{ count: number; error?: string }> => {
    try {
      const sid = getStoredSessionId()
      const res = await fetch(`${API_BASE}/satellites/upload/text`, {
        method: "POST",
        headers: { ...makeHeaders(sid), "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ tle_text: text }),
      })
      if (!res.ok) return { count: 0, error: `Ошибка ${res.status}` }
      const json: UploadResult = await res.json()
      const newSid = json.session_id ?? getStoredSessionId()
      if (newSid) { storeSessionId(newSid); setSessionId(newSid) }
      setSessionSats(parseUploadResult(json))
      return { count: json.count }
    } catch (e) {
      return { count: 0, error: String(e) }
    }
  }, [])

  const clearSession = useCallback(async () => {
    const sid = getStoredSessionId()
    try {
      await fetch(`${API_BASE}/satellites/session`, {
        method: "DELETE",
        headers: makeHeaders(sid),
        credentials: "include",
      })
    } catch { /* ignore */ }
    clearStoredSessionId()
    setSessionSats([])
    setSessionId(null)
  }, [])

  return { sessionId, sessionSats, loadingSession, uploadFile, uploadText, clearSession }
}
