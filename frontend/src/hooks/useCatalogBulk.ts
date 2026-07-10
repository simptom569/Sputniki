import { useState, useRef } from "react"
import { API_BASE } from "@/lib/constants"
import { makeHeaders } from "@/hooks/useSession"
import type { CatalogEntry } from "@/types/satellite"

async function fetchCatalogPages(sessionParam: string, sessionId: string | null): Promise<Map<number, CatalogEntry>> {
  const headers = makeHeaders(sessionId)
  const PAGE = 1000

  const firstRes = await fetch(
    `${API_BASE}/catalog?limit=${PAGE}&offset=0${sessionParam}`,
    { headers, credentials: "include" }
  )
  const firstJson = await firstRes.json()
  const total: number = firstJson.total
  const allItems: CatalogEntry[] = [...firstJson.items]

  const pageCount = Math.ceil(total / PAGE)
  if (pageCount > 1) {
    const pages = await Promise.all(
      Array.from({ length: pageCount - 1 }, (_, i) =>
        fetch(
          `${API_BASE}/catalog?limit=${PAGE}&offset=${(i + 1) * PAGE}${sessionParam}`,
          { headers, credentials: "include" }
        )
          .then(r => r.json())
          .then(j => j.items as CatalogEntry[])
      )
    )
    for (const page of pages) allItems.push(...page)
  }

  const map = new Map<number, CatalogEntry>()
  for (const entry of allItems) map.set(entry.NORAD_CAT_ID, entry)
  return map
}

export function useCatalogBulk() {
  // Two separate caches: base (tle_only) and session
  const baseCache = useRef<Map<number, CatalogEntry> | null>(null)
  const sessionCache = useRef<Map<number, CatalogEntry> | null>(null)

  const [catalog, setCatalog] = useState<Map<number, CatalogEntry>>(new Map())
  const [loadingCatalog, setLoadingCatalog] = useState(false)
  const [catalogLoaded, setCatalogLoaded] = useState(false)
  // Track which mode the current `catalog` corresponds to
  const loadedMode = useRef<"base" | "session" | null>(null)

  async function loadAll(sessionOnly: boolean, sessionId: string | null) {
    const targetMode = sessionOnly ? "session" : "base"

    // Already loaded for this mode — just switch the exposed map
    if (targetMode === "base" && baseCache.current) {
      setCatalog(baseCache.current)
      loadedMode.current = "base"
      setCatalogLoaded(true)
      return
    }
    if (targetMode === "session" && sessionCache.current) {
      setCatalog(sessionCache.current)
      loadedMode.current = "session"
      setCatalogLoaded(true)
      return
    }

    setLoadingCatalog(true)
    setCatalogLoaded(false)
    try {
      const sessionParam = sessionOnly ? "&session=true" : "&tle_only=true"
      const map = await fetchCatalogPages(sessionParam, sessionId)

      if (sessionOnly) sessionCache.current = map
      else baseCache.current = map

      setCatalog(map)
      loadedMode.current = targetMode
      setCatalogLoaded(true)
    } catch (err) {
      console.error("Failed to fetch catalog bulk", err)
    } finally {
      setLoadingCatalog(false)
    }
  }

  function resetSessionCache() {
    sessionCache.current = null
    // If currently showing session catalog, clear it
    if (loadedMode.current === "session") {
      setCatalog(new Map())
      setCatalogLoaded(false)
      loadedMode.current = null
    }
  }

  return { catalog, loadingCatalog, catalogLoaded, loadAll, resetSessionCache }
}
