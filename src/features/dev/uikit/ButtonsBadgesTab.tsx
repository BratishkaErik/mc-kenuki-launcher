import { Loader2, Play, RotateCcw, Settings, Trash2, X } from "lucide-react";
import {
  Badge,
  Button,
  Hitbox,
  IconButton,
  SectionCard,
  Text,
} from "../../../components/ui";

export function ButtonsBadgesTab() {
  return (
    <div className="flex flex-col gap-5">
      {/* 1. Action Buttons & Interactive States */}
      <SectionCard title="Кнопки действий">
        <div className="overflow-x-auto p-2 -m-2">
          <div className="grid min-w-[600px] grid-cols-[130px_repeat(4,minmax(0,1fr))] items-center gap-3 text-[12px]">
            <Text variant="meta" className="font-semibold">Роль</Text>
            <Text variant="meta" className="font-semibold">Обычная</Text>
            <Text variant="meta" className="font-semibold">С клавиатуры</Text>
            <Text variant="meta" className="font-semibold">Недоступна</Text>
            <Text variant="meta" className="font-semibold">В процессе</Text>

            <Text variant="body" className="font-semibold">Главное действие</Text>
            <div>
              <Button variant="primary" size="sm" sheen>
                <Play className="h-3.5 w-3.5" />
                Играть
              </Button>
            </div>
            <div>
              <Button variant="primary" size="sm" className="outline-2 outline-offset-2 outline-[var(--accent)]">
                Играть
              </Button>
            </div>
            <div>
              <Button variant="primary" size="sm" disabled>
                Играть
              </Button>
            </div>
            <div>
              <Button variant="primary" size="sm" className="cursor-wait brightness-95">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Запуск
              </Button>
            </div>

            <Text variant="body" className="font-semibold">Второстепенное</Text>
            <div>
              <Button variant="secondary" size="sm">
                <RotateCcw className="h-3.5 w-3.5" />
                Проверить
              </Button>
            </div>
            <div>
              <Button variant="secondary" size="sm" className="outline-2 outline-offset-2 outline-[var(--accent)]">
                Проверить
              </Button>
            </div>
            <div>
              <Button variant="secondary" size="sm" disabled>
                Проверить
              </Button>
            </div>
            <div>
              <Button variant="secondary" size="sm" className="cursor-wait">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Проверка
              </Button>
            </div>

            <Text variant="body" className="font-semibold">Опасное / Стоп</Text>
            <div>
              <Button variant="danger" size="sm">
                <Trash2 className="h-3.5 w-3.5" />
                Остановить
              </Button>
            </div>
            <div>
              <Button variant="danger" size="sm" className="outline-2 outline-offset-2 outline-rose-400">
                Остановить
              </Button>
            </div>
            <div>
              <Button variant="danger" size="sm" disabled>
                Остановить
              </Button>
            </div>
            <div>
              <Button variant="danger" size="sm" className="cursor-wait">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Стоп
              </Button>
            </div>
          </div>
        </div>
      </SectionCard>

      {/* 2. Badges & Icon Hitboxes */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <SectionCard title="Бейджи и статусы">
          <Text variant="meta">
            Используются для состояния сервера, тегов версии и системных уведомлений
          </Text>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Badge tone="ok" dot pulse>Онлайн</Badge>
            <Badge tone="accent">NEOFORGE 1.21.1</Badge>
            <Badge tone="warn" dot>Нет связи</Badge>
            <Badge tone="danger">Ошибка</Badge>
            <Badge tone="neutral" caps={false}>v2026.12.7</Badge>
          </div>
        </SectionCard>

        <SectionCard title="Компактные иконки и удобство нажатия">
          <Text variant="meta">
            Иконка выглядит компактно, но область клика расширена до 36×36px
          </Text>
          <div className="flex items-center gap-4 pt-1">
            <IconButton aria-label="Настройки">
              <Settings className="h-4 w-4" />
            </IconButton>

            <Hitbox aria-label="Закрыть" className="ring-1 ring-dashed ring-[var(--accent)]">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--control-bg)] text-[var(--text-secondary)] group-hover:bg-[var(--control-hover)]">
                <X className="h-3 w-3" />
              </span>
            </Hitbox>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
