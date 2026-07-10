import { useRef, useState } from "react"

export function TleUploadPanel({
  open,
  onClose,
  sessionSatsCount,
  sessionOnly,
  onToggleSessionOnly,
  onUploadFile,
  onUploadText,
  onClearSession,
}: {
  open: boolean
  onClose: () => void
  sessionSatsCount: number
  sessionOnly: boolean
  onToggleSessionOnly: () => void
  onUploadFile: (file: File) => Promise<{ count: number; error?: string }>
  onUploadText: (text: string) => Promise<{ count: number; error?: string }>
  onClearSession: () => void
}) {
  const [tab, setTab] = useState<"file" | "text">("file")
  const [dragging, setDragging] = useState(false)
  const [tleText, setTleText] = useState("")
  const [status, setStatus] = useState<{ type: "success" | "error"; msg: string } | null>(null)
  const [loading, setLoading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  if (!open) return null

  async function handleFile(file: File) {
    setLoading(true)
    setStatus(null)
    const result = await onUploadFile(file)
    setLoading(false)
    if (result.error) setStatus({ type: "error", msg: result.error })
    else setStatus({ type: "success", msg: `Загружено ${result.count} спутников` })
  }

  async function handleTextUpload() {
    if (!tleText.trim()) return
    setLoading(true)
    setStatus(null)
    const result = await onUploadText(tleText.trim())
    setLoading(false)
    if (result.error) setStatus({ type: "error", msg: result.error })
    else {
      setStatus({ type: "success", msg: `Загружено ${result.count} спутников` })
      setTleText("")
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }

  const tabCls = (active: boolean) =>
    `flex-1 text-xs py-1.5 rounded-md font-mono transition-colors ${
      active ? "bg-white/10 text-white/90" : "text-white/40 hover:text-white/70"
    }`

  return (
    <div className="w-80">
      <div className="bg-black/85 border border-white/10 backdrop-blur-md rounded-xl shadow-2xl overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <span className="text-white/70 text-xs font-mono">Загрузка TLE</span>
          <div className="flex items-center gap-3">
            {sessionSatsCount > 0 && (
              <button
                onClick={onClearSession}
                className="text-[10px] text-red-400/70 hover:text-red-400 font-mono transition-colors"
              >
                очистить ({sessionSatsCount})
              </button>
            )}
            <button
              onClick={onClose}
              className="text-white/30 hover:text-white/70 transition-colors text-lg leading-none"
            >
              ×
            </button>
          </div>
        </div>

        {/* Session mode toggle */}
        {sessionSatsCount > 0 && (
          <div className="px-4 py-2.5 border-b border-white/8 flex items-center justify-between gap-3">
            <span className="text-white/40 text-[10px] font-mono">Режим отображения</span>
            <button
              onClick={onToggleSessionOnly}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-mono transition-colors
                ${sessionOnly
                  ? "bg-orange-400/15 border-orange-400/30 text-orange-300"
                  : "bg-white/5 border-white/10 text-white/50 hover:border-white/20 hover:text-white/80"}`}
            >
              {sessionOnly ? (
                <>
                  <span className="w-1.5 h-1.5 rounded-full bg-orange-400 shrink-0" />
                  Только свои
                </>
              ) : (
                <>
                  <span className="w-1.5 h-1.5 rounded-full bg-white/20 shrink-0" />
                  Все спутники
                </>
              )}
            </button>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-1 px-3 pt-3">
          <button className={tabCls(tab === "file")} onClick={() => setTab("file")}>Файл</button>
          <button className={tabCls(tab === "text")} onClick={() => setTab("text")}>Текст TLE</button>
        </div>

        <div className="px-3 pb-3 pt-2">
          {tab === "file" ? (
            <div
              className={`relative border-2 border-dashed rounded-lg p-6 flex flex-col items-center gap-2 transition-colors cursor-pointer
                ${dragging ? "border-orange-400/60 bg-orange-400/5" : "border-white/15 hover:border-white/30"}`}
              onDragOver={e => { e.preventDefault(); setDragging(true) }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".tle,.txt,text/plain"
                className="hidden"
                onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = "" }}
              />
              <svg className="w-8 h-8 text-white/20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="17 8 12 3 7 8"/>
                <line x1="12" y1="3" x2="12" y2="15"/>
              </svg>
              <span className="text-white/40 text-xs text-center">
                {dragging ? "Отпустите файл" : "Перетащите .tle или .txt\nили нажмите для выбора"}
              </span>
              <span className="text-white/20 text-[10px]">TLE, TXT</span>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <textarea
                value={tleText}
                onChange={e => setTleText(e.target.value)}
                placeholder={"ISS (ZARYA)\n1 25544U 98067A ...\n2 25544  51.6400 ..."}
                className="w-full h-36 bg-black/40 border border-white/10 rounded-lg text-white/80 text-[11px] font-mono px-3 py-2.5 focus:outline-none focus:border-orange-400/40 resize-none placeholder:text-white/15"
              />
              <button
                onClick={handleTextUpload}
                disabled={loading || !tleText.trim()}
                className="w-full py-1.5 rounded-lg bg-orange-400/15 border border-orange-400/30 text-orange-300 text-xs font-mono hover:bg-orange-400/25 transition-colors disabled:opacity-40 disabled:pointer-events-none"
              >
                {loading ? "Загрузка…" : "Загрузить"}
              </button>
            </div>
          )}

          {loading && tab === "file" && (
            <div className="mt-2 text-xs font-mono text-white/40 animate-pulse text-center">Загрузка…</div>
          )}
          {status && (
            <div className={`mt-2 text-xs font-mono text-center px-2 py-1.5 rounded-lg ${
              status.type === "success"
                ? "text-green-400/80 bg-green-400/5 border border-green-400/20"
                : "text-red-400/80 bg-red-400/5 border border-red-400/20"
            }`}>
              {status.msg}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
