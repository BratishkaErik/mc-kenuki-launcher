import { ArrowUpRight, Play, RefreshCw, Square, WifiOff } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Surface } from "../../../components/ui/Surface";

const MOCK_PLAYERS = ["Kenuki", "TheJustRusik", "AlexCraft", "Mila"];

export function PatternsTab() {
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Pattern 1: Server Status Card states */}
        <Surface elevation={2} radius="card" glow contentClassName="flex flex-col gap-3 p-4">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[14px] font-bold">Карточка сервера (3 состояния)</h2>
            <span className="ot-badge text-[11px] text-[var(--text-muted)]">PATTERN</span>
          </div>

          <Surface elevation={0} radius="track" contentClassName="flex items-center justify-between p-3">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="status-halo-pulse absolute inset-0 rounded-full bg-emerald-400" />
                <span className="relative h-2.5 w-2.5 rounded-full bg-emerald-400" />
              </span>
              <span className="text-[13px] font-bold">mc.kenuki.dev</span>
              <span className="ot-badge rounded bg-[var(--status-ok-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--status-ok-text)]">
                ОНЛАЙН
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
              Карта <ArrowUpRight className="h-3 w-3" />
            </span>
          </Surface>

          <Surface elevation={0} radius="track" contentClassName="flex items-center justify-between p-3">
            <div className="flex items-center gap-2">
              <WifiOff className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              <span className="text-[13px] font-semibold text-[var(--text-secondary)]">Сервер оффлайн</span>
            </div>
            <span className="text-[11px] text-[var(--text-muted)]">Тех. работы</span>
          </Surface>

          <Surface elevation={0} radius="track" contentClassName="flex items-center justify-between p-3">
            <div className="flex flex-col">
              <span className="text-[12px] font-semibold text-[var(--status-warn-text)]">
                Нет связи с сервером
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">Доступен оффлайн-запуск</span>
            </div>
            <Button variant="ghost" size="sm">
              <RefreshCw className="h-3 w-3" />
              Повторить
            </Button>
          </Surface>
        </Surface>

        {/* Pattern 2: Player Presence Chips + Launch Dock */}
        <Surface elevation={2} radius="card" glow contentClassName="flex flex-col justify-between gap-4 p-4">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-bold">Сейчас в игре (Player Chips)</h2>
              <span className="tabular-nums rounded-full bg-[var(--control-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                4 / 50
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {MOCK_PLAYERS.map((nick) => (
                <div
                  key={nick}
                  className="inline-flex items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--control-bg)] px-2.5 py-1.5 text-[12px] font-medium"
                >
                  <span className="relative flex h-5 w-5 items-center justify-center rounded-[5px] bg-gradient-to-br from-[var(--accent)] to-[var(--accent-2)] text-[10px] font-bold text-[var(--accent-ink)] ring-1 ring-white/15 drop-shadow-sm">
                    {nick[0]}
                    <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-[var(--elev-2-bg)]" />
                  </span>
                  <span>{nick}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
            <Button variant="primary" size="md" sheen>
              <Play className="h-3.5 w-3.5 fill-current" />
              Играть на KenukiMC
            </Button>
            <Button variant="danger" size="md">
              <Square className="h-3 w-3 fill-current" />
              Остановить
            </Button>
          </div>
        </Surface>
      </div>
    </div>
  );
}
