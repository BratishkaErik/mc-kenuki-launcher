import { useState } from "react";
import {
  ArrowLeftRight,
  Check,
  ChevronRight,
  Clock,
  Lock,
  Play,
  Send,
  Server,
  Users,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Badge, Button, Surface } from "../../../components/ui";

interface MockServer {
  slug: string;
  name: string;
  subtitle: string;
  loader: string;
  mcVersion: string;
  javaVersion: number;
  online: boolean;
  playersOnline: number;
  isPublic: boolean;
  hasAccess: boolean;
  requestStatus?: "PENDING" | null;
}

const MOCK_SERVERS: MockServer[] = [
  {
    slug: "techno-warfare",
    name: "Techno Warfare",
    subtitle: "Индустриальная и техномагическая сборка",
    loader: "NEOFORGE",
    mcVersion: "1.21.1",
    javaVersion: 21,
    online: true,
    playersOnline: 14,
    isPublic: true,
    hasAccess: true,
  },
  {
    slug: "rlcraft",
    name: "RLCraft 2.9.3",
    subtitle: "Хардкорное выживание с драконами и подземельями",
    loader: "FORGE",
    mcVersion: "1.12.2",
    javaVersion: 8,
    online: true,
    playersOnline: 6,
    isPublic: false,
    hasAccess: false,
    requestStatus: null,
  },
  {
    slug: "sky-tech",
    name: "SkyTech Horizon",
    subtitle: "Скайблок с Create и AE2 (пример 3-го сервера)",
    loader: "NEOFORGE",
    mcVersion: "1.21.1",
    javaVersion: 21,
    online: false,
    playersOnline: 0,
    isPublic: false,
    hasAccess: false,
    requestStatus: "PENDING",
  },
];

type VariantId = "A" | "B" | "C";

function StatusDot({ online }: { online: boolean }) {
  return (
    <span className="relative flex h-2 w-2 items-center justify-center" aria-hidden="true">
      {online && (
        <span
          className="status-halo-pulse absolute inset-[-3px] rounded-full"
          style={{ backgroundColor: "var(--status-ok-text)" }}
        />
      )}
      <span
        className="relative h-1.5 w-1.5 rounded-full"
        style={{
          backgroundColor: online ? "var(--status-ok-text)" : "var(--text-muted)",
        }}
      />
    </span>
  );
}

function VariantFrame({
  title,
  description,
  variant,
}: {
  title: string;
  description: string;
  variant: VariantId;
}) {
  const [selectedSlug, setSelectedSlug] = useState<string>("techno-warfare");
  const [expanded, setExpanded] = useState(false);

  const active = MOCK_SERVERS.find((s) => s.slug === selectedSlug) ?? MOCK_SERVERS[0];

  const handlePick = (slug: string) => {
    setSelectedSlug(slug);
    setExpanded(false);
  };

  return (
    <Surface elevation={1} radius="card" contentClassName="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-[14px] font-bold text-[var(--text-primary)]">{title}</h3>
          <p className="text-[12px] text-[var(--text-muted)]">{description}</p>
        </div>
        <Button
          variant={expanded ? "primary" : "secondary"}
          size="sm"
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? "Закрыть оверлей" : "Открыть выбор"}
        </Button>
      </div>

      {/* Simulated Launcher Bento Viewport */}
      <div className="relative h-[300px] overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] p-4">
        {/* Background Bento Content */}
        <div className="grid h-full grid-cols-[1.06fr_1fr] gap-4">
          {/* Left Column: Server Card */}
          <div className="flex flex-col gap-3">
            <div
              className="relative rounded-[var(--radius-card)] border border-[var(--border-subtle)] p-3 backdrop-blur-md saturate-150"
              style={{
                background: "rgba(255, 255, 255, 0.12)",
                boxShadow:
                  "inset 0 1px 0 var(--rim-specular), 0 12px 30px -14px rgba(0, 0, 0, 0.28)",
              }}
            >
              <div className="flex flex-col gap-2.5">
                {/* Top Status Row */}
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <div
                    className="flex items-center gap-2 text-[12px] font-semibold"
                    style={{
                      color: active.online ? "var(--status-ok-text)" : "var(--text-muted)",
                    }}
                  >
                    <StatusDot online={active.online} />
                    <span>{active.online ? `Онлайн · ${active.playersOnline}` : "Оффлайн"}</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {variant === "A" && (
                      <button
                        type="button"
                        onClick={() => setExpanded(true)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--border-default)] bg-[var(--control-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent-text)]"
                      >
                        <ArrowLeftRight className="h-3 w-3" />
                        <span>Другой сервер</span>
                      </button>
                    )}
                    {variant === "C" && (
                      <button
                        type="button"
                        onClick={() => setExpanded(true)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--accent)]/40 bg-[rgba(var(--accent-rgb),0.14)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-text)] transition hover:bg-[rgba(var(--accent-rgb),0.22)]"
                      >
                        <Server className="h-3 w-3" />
                        <span>Сменить</span>
                      </button>
                    )}
                    <Badge tone="neutral">
                      {active.loader} {active.mcVersion}
                    </Badge>
                  </div>
                </div>

                {/* Inner Elevated Hero Tile */}
                <Surface
                  elevation={2}
                  radius="track"
                  glow
                  contentClassName="flex items-center justify-between gap-3 p-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-[17px] font-bold leading-6 tracking-tight text-[var(--text-primary)]">
                        {active.name}
                      </span>
                      {variant === "B" && (
                        <button
                          type="button"
                          onClick={() => setExpanded(true)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--control-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] transition hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
                        >
                          <span>Серверы</span>
                          <ChevronRight className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                    <div className="mt-0.5 truncate text-[12px] text-[var(--text-secondary)]">
                      {active.hasAccess
                        ? active.subtitle
                        : active.requestStatus === "PENDING"
                          ? "Заявка на вступление на рассмотрении"
                          : "Приватный сервер — нужен доступ"}
                    </div>
                  </div>

                  {active.hasAccess ? (
                    <Button variant="primary" size="sm">
                      <Play className="h-3.5 w-3.5" />
                      <span>Играть</span>
                    </Button>
                  ) : (
                    <Button variant="secondary" size="sm">
                      <Send className="h-3.5 w-3.5" />
                      <span>Заявка</span>
                    </Button>
                  )}
                </Surface>
              </div>
            </div>

            {/* Mock Players Card */}
            <Surface elevation={1} radius="card" contentClassName="flex-1 p-3">
              <div className="flex items-center justify-between text-[12px] text-[var(--text-muted)]">
                <span className="font-semibold text-[var(--text-secondary)]">Сейчас играют</span>
                <span>{active.playersOnline}</span>
              </div>
              <div className="mt-2 text-[11px] text-[var(--text-muted)]">
                Список игроков выбранного сервера…
              </div>
            </Surface>
          </div>

          {/* Right Column: Mock News */}
          <Surface elevation={1} radius="card" contentClassName="flex flex-col gap-2 p-3">
            <div className="text-[12px] font-semibold text-[var(--text-secondary)]">Новости проекта</div>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--control-bg)]/40 p-2.5 text-[11px] text-[var(--text-muted)]">
              Запуск RLCraft 2.9.3 для участников закрытого доступа…
            </div>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--control-bg)]/40 p-2.5 text-[11px] text-[var(--text-muted)]">
              Обновление сборки Techno Warfare до ревизии #42…
            </div>
          </Surface>
        </div>

        {/* Full-Edge Transparent Glass Overlay */}
        <AnimatePresence>
          {expanded && (
            <motion.div
              key="overlay"
              initial={{ opacity: 0, scale: variant === "C" ? 0.96 : 1 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: variant === "C" ? 0.96 : 1 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-0 z-20 flex flex-col gap-3 border border-[var(--border-default)] p-4 backdrop-blur-xl saturate-150"
              style={{
                background:
                  variant === "A"
                    ? "rgba(18, 22, 34, 0.62)"
                    : variant === "B"
                      ? "linear-gradient(135deg, rgba(16, 20, 32, 0.78), rgba(16, 20, 32, 0.56))"
                      : "rgba(12, 16, 26, 0.70)",
                boxShadow: "inset 0 1px 0 rgba(255,255,255,0.14)",
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Server className="h-4 w-4 text-[var(--accent-text)]" />
                  <span className="text-[14px] font-bold text-white">Выбор сервера</span>
                  <Badge tone="neutral">
                    {MOCK_SERVERS.reduce((acc, s) => acc + s.playersOnline, 0)} онлайн
                  </Badge>
                </div>
                <button
                  type="button"
                  onClick={() => setExpanded(false)}
                  className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/10 text-white/80 transition hover:bg-white/20 hover:text-white"
                  aria-label="Закрыть"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Variant A: 2-Column Glass Card Grid */}
              {variant === "A" && (
                <div className="grid flex-1 grid-cols-2 gap-3 overflow-y-auto pr-1">
                  {MOCK_SERVERS.map((srv) => {
                    const isSelected = srv.slug === selectedSlug;
                    return (
                      <button
                        key={srv.slug}
                        type="button"
                        onClick={() => handlePick(srv.slug)}
                        className={`flex cursor-pointer flex-col justify-between gap-2 rounded-xl border p-3 text-left transition ${
                          isSelected
                            ? "border-[var(--accent)] bg-[rgba(var(--accent-rgb),0.16)]"
                            : "border-white/12 bg-white/6 hover:border-white/25 hover:bg-white/10"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                            <StatusDot online={srv.online} />
                            <span className="text-white/80">
                              {srv.loader} {srv.mcVersion}
                            </span>
                          </div>
                          {!srv.isPublic && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/18 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                              <Lock className="h-2.5 w-2.5" />
                              Приватный
                            </span>
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5 text-[14px] font-bold text-white">
                            <span>{srv.name}</span>
                            {isSelected && <Check className="h-3.5 w-3.5 text-[var(--accent-text)]" />}
                          </div>
                          <p className="mt-0.5 line-clamp-1 text-[11px] text-white/65">
                            {srv.subtitle}
                          </p>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-white/70">
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            {srv.playersOnline}
                          </span>
                          <span>
                            {srv.hasAccess
                              ? "Доступ открыт"
                              : srv.requestStatus === "PENDING"
                                ? "На рассмотрении"
                                : "Подать заявку →"}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Variant B: Horizontal Accent Cards */}
              {variant === "B" && (
                <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto pr-1">
                  {MOCK_SERVERS.map((srv) => {
                    const isSelected = srv.slug === selectedSlug;
                    return (
                      <div
                        key={srv.slug}
                        onClick={() => handlePick(srv.slug)}
                        className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition ${
                          isSelected
                            ? "border-[var(--accent)] bg-[rgba(var(--accent-rgb),0.15)] shadow-[inset_3px_0_0_var(--accent)]"
                            : "border-white/10 bg-white/5 hover:border-white/25 hover:bg-white/10"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-white/8 text-[var(--accent-text)]">
                            {srv.isPublic ? <Server className="h-4.5 w-4.5" /> : <Lock className="h-4 w-4 text-amber-300" />}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-[14px] font-bold text-white">
                                {srv.name}
                              </span>
                              <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-mono text-white/75">
                                {srv.loader} {srv.mcVersion} · Java {srv.javaVersion}
                              </span>
                            </div>
                            <p className="truncate text-[11px] text-white/65">{srv.subtitle}</p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-3">
                          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-white/80">
                            <StatusDot online={srv.online} />
                            <span>{srv.playersOnline}</span>
                          </div>
                          {isSelected ? (
                            <Badge tone="accent">Выбран</Badge>
                          ) : srv.hasAccess ? (
                            <Badge tone="neutral">Выбрать</Badge>
                          ) : srv.requestStatus === "PENDING" ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/18 px-2 py-0.5 text-[11px] text-amber-300">
                              <Clock className="h-3 w-3" />
                              Ожидает
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] text-white">
                              <Send className="h-3 w-3" />
                              Заявка
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Variant C: Compact Spotlight List */}
              {variant === "C" && (
                <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-2">
                  {MOCK_SERVERS.map((srv) => {
                    const isSelected = srv.slug === selectedSlug;
                    return (
                      <button
                        key={srv.slug}
                        type="button"
                        onClick={() => handlePick(srv.slug)}
                        className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition ${
                          isSelected
                            ? "border-[var(--accent)] bg-[rgba(var(--accent-rgb),0.18)]"
                            : "border-white/12 bg-white/7 hover:border-white/25 hover:bg-white/12"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <StatusDot online={srv.online} />
                          <div>
                            <div className="flex items-center gap-1.5 text-[13px] font-bold text-white">
                              <span>{srv.name}</span>
                              {!srv.isPublic && <Lock className="h-3 w-3 text-amber-300" />}
                            </div>
                            <div className="text-[11px] text-white/60">
                              {srv.loader} {srv.mcVersion} · Java {srv.javaVersion}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 text-[12px] text-white/80">
                          <span className="tabular-nums">{srv.playersOnline}</span>
                          {isSelected && <Check className="h-4 w-4 text-[var(--accent-text)]" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Surface>
  );
}

export function ServerSelectorTab() {
  return (
    <div className="flex flex-col gap-5">
      <VariantFrame
        variant="A"
        title="Вариант A — Liquid Glass Grid (Сетка карточек до краёв)"
        description="Кнопка «Другой сервер» внутри верхней строки карточки. По клику раскрывается прозрачное матовое стекло на всё окно с сеткой 2×N."
      />
      <VariantFrame
        variant="B"
        title="Вариант B — Accent Split List (Горизонтальные карточки с полосой акцента)"
        description="Компактная кнопка «Серверы ›» прямо рядом с названием сервера. Растягивается до краёв со строками серверов, статусом Java/Loader и кнопкой заявки."
      />
      <VariantFrame
        variant="C"
        title="Вариант C — Spotlight Stack (Центрированный стек)"
        description="Мини-пилюля «Сменить» в шапке карточки. По клику мягкий блюр на всё окно с центрированными компактными плашками серверов."
      />
    </div>
  );
}
