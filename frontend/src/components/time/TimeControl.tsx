import { DateTimePicker } from "./DateTimePicker"

export const SPEEDS = [1, 60, 600, 3600, 21600, 86400]
export const SPEED_LABELS: Record<number, string> = {
  1: "1×",
  60: "1 мин/с",
  600: "10 мин/с",
  3600: "1 ч/с",
  21600: "6 ч/с",
  86400: "1 д/с",
}

export function TimeControl({
  simTime, playing, speed, direction,
  onPlayPause, onSpeedUp, onSpeedDown, onSetDirection, onReset, onTimeChange,
}: {
  simTime: Date
  playing: boolean
  speed: number
  direction: 1 | -1
  onPlayPause: () => void
  onSpeedUp: () => void
  onSpeedDown: () => void
  onSetDirection: (d: 1 | -1) => void
  onReset: () => void
  onTimeChange: (d: Date) => void
}) {
  const speedIdx = SPEEDS.indexOf(speed)
  const canSlower = speedIdx > 0
  const canFaster = speedIdx < SPEEDS.length - 1
  const isNow = Math.abs(simTime.getTime() - Date.now()) < 5000

  return (
    <div>
      <div className="bg-black/80 border border-white/10 backdrop-blur-md rounded-xl shadow-2xl w-80">

        <div className="px-3 pt-3 pb-2 flex items-center gap-2">
          <div className="flex-1 min-w-0">
            <DateTimePicker value={simTime} onChange={onTimeChange} />
          </div>
          {!isNow && (
            <button
              onClick={onReset}
              className="shrink-0 text-[10px] text-orange-400/70 hover:text-orange-400 font-mono whitespace-nowrap transition-colors"
            >
              сейчас
            </button>
          )}
        </div>

        <div className="px-3 pb-3 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-1">

            {/* Slower */}
            <button
              onClick={onSpeedDown}
              disabled={!canSlower}
              title="Медленнее"
              className="flex items-center justify-center w-7 h-7 rounded-lg transition-colors text-white/50 hover:text-white/90 hover:bg-white/8 disabled:opacity-20 disabled:pointer-events-none"
            >
              <svg className="w-3.5 h-3.5 -scale-x-100" viewBox="0 0 14 12" fill="currentColor">
                <path d="M1 2l5 4-5 4V2z"/>
                <path d="M7 2l5 4-5 4V2z"/>
              </svg>
            </button>

            {/* Rewind */}
            <button
              onClick={() => { onSetDirection(-1); if (!playing) onPlayPause() }}
              title="Назад"
              className={`flex items-center justify-center w-8 h-8 rounded-lg border transition-colors
                ${playing && direction === -1
                  ? "bg-sky-400/15 border-sky-400/40 text-sky-300"
                  : "bg-white/5 border-white/10 text-white/60 hover:bg-white/10 hover:text-white/90"}`}
            >
              <svg className="w-3.5 h-3.5 -scale-x-100" viewBox="0 0 12 12" fill="currentColor">
                <path d="M3 2l7 4-7 4V2z"/>
              </svg>
            </button>

            {/* Play/Pause */}
            <button
              onClick={onPlayPause}
              title={playing ? "Пауза" : "Воспроизвести"}
              className="flex items-center justify-center w-10 h-10 rounded-xl bg-orange-400/15 border border-orange-400/30 hover:bg-orange-400/25 hover:border-orange-400/50 transition-colors text-orange-300"
            >
              {playing ? (
                <svg className="w-3.5 h-3.5" viewBox="0 0 12 12" fill="currentColor">
                  <rect x="2" y="1.5" width="3" height="9" rx="0.8"/>
                  <rect x="7" y="1.5" width="3" height="9" rx="0.8"/>
                </svg>
              ) : (
                <svg className={`w-3.5 h-3.5 ${direction === -1 ? "-scale-x-100" : "translate-x-px"}`} viewBox="0 0 12 12" fill="currentColor">
                  <path d="M3 2l7 4-7 4V2z"/>
                </svg>
              )}
            </button>

            {/* Forward */}
            <button
              onClick={() => { onSetDirection(1); if (!playing) onPlayPause() }}
              title="Вперёд"
              className={`flex items-center justify-center w-8 h-8 rounded-lg border transition-colors
                ${playing && direction === 1
                  ? "bg-orange-400/15 border-orange-400/30 text-orange-300"
                  : "bg-white/5 border-white/10 text-white/60 hover:bg-white/10 hover:text-white/90"}`}
            >
              <svg className="w-3.5 h-3.5 translate-x-px" viewBox="0 0 12 12" fill="currentColor">
                <path d="M3 2l7 4-7 4V2z"/>
              </svg>
            </button>

            {/* Faster */}
            <button
              onClick={onSpeedUp}
              disabled={!canFaster}
              title="Быстрее"
              className="flex items-center justify-center w-7 h-7 rounded-lg transition-colors text-white/50 hover:text-white/90 hover:bg-white/8 disabled:opacity-20 disabled:pointer-events-none"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 14 12" fill="currentColor">
                <path d="M1 2l5 4-5 4V2z"/>
                <path d="M7 2l5 4-5 4V2z"/>
              </svg>
            </button>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <div className={`w-1.5 h-1.5 rounded-full shrink-0 transition-colors ${playing ? (direction === -1 ? "bg-sky-400 animate-pulse" : "bg-orange-400 animate-pulse") : "bg-white/15"}`} />
              <span className="text-white/40 text-[10px] font-mono tabular-nums">
                {simTime.toISOString().replace("T", " ").slice(0, 19)} UTC
              </span>
            </div>
            <span className={`text-[10px] font-mono transition-colors ${playing ? (direction === -1 ? "text-sky-400/70" : "text-orange-400/70") : "text-white/25"}`}>
              {direction === -1 ? "−" : "+"}{SPEED_LABELS[speed]}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
