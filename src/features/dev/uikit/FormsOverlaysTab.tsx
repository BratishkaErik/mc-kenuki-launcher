import { useRef, useState } from "react";
import { ChevronDown, FolderOpen } from "lucide-react";
import {
  AnchoredPopover,
  Button,
  MenuItem,
  OverlaySheet,
  SectionCard,
  SegmentedControl,
  SettingRow,
  Slider,
  Switch,
  Text,
} from "../../../components/ui";

export function FormsOverlaysTab() {
  const [segAccent, setSegAccent] = useState<"auto" | "fast" | "safe">("auto");
  const [segNeutral, setSegNeutral] = useState<"dark" | "light">("dark");
  const [ramMb, setRamMb] = useState(4096);
  const [tray, setTray] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);

  return (
    <div className="relative flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <SectionCard title="Переключатели и строки настроек">
          <SettingRow
            title="Режим запуска"
            description="Выбор профиля скорости"
            control={
              <SegmentedControl
                value={segAccent}
                onChange={setSegAccent}
                tone="accent"
                layoutId="uikit-seg-accent"
                options={[
                  { id: "auto", label: "Авто" },
                  { id: "fast", label: "Быстро" },
                  { id: "safe", label: "Надёжно" },
                ]}
              />
            }
          />
          <SettingRow
            title="Оформление"
            control={
              <SegmentedControl
                value={segNeutral}
                onChange={setSegNeutral}
                tone="neutral"
                layoutId="uikit-seg-neutral"
                options={[
                  { id: "dark", label: "Тёмная" },
                  { id: "light", label: "Светлая" },
                ]}
              />
            }
          />
          <SettingRow
            title="Сворачивать в трей"
            description="Плавное переключение состояния"
            control={<Switch checked={tray} onChange={setTray} ariaLabel="Сворачивать в трей" />}
          />
          <SettingRow
            title="Файлы игры"
            description="C:\Users\Erik\AppData\Roaming\kenuki\instance"
            monoDescription
            control={
              <Button variant="secondary" size="sm">
                <FolderOpen className="h-3.5 w-3.5" />
                Открыть
              </Button>
            }
          />
        </SectionCard>

        <SectionCard title="Ползунок и всплывающие окна" contentClassName="justify-between">
          <div className="flex flex-col gap-2">
            <div className="flex justify-between text-[12px]">
              <Text variant="body">Выделено оперативной памяти</Text>
              <span className="tabular-nums text-[13px] font-bold">{ramMb} МБ</span>
            </div>
            <Slider min={2048} max={16384} step={512} value={ramMb} onChange={setRamMb} ariaLabel="ОЗУ" />
          </div>

          <div className="flex flex-col gap-2 border-t border-[var(--border-subtle)] pt-3">
            <Text variant="meta">
              Выпадающие меню и модальные листы с синхронным затемнением
            </Text>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Button
                ref={menuBtnRef}
                variant="secondary"
                size="sm"
                onClick={() => setMenuOpen((o) => !o)}
              >
                <span>Выпадающее меню</span>
                <ChevronDown className="h-3.5 w-3.5" />
              </Button>

              <Button variant="secondary" size="sm" onClick={() => setSheetOpen(true)}>
                Открыть модальный лист
              </Button>

              <AnchoredPopover open={menuOpen} anchorRef={menuBtnRef} className="min-w-[180px]">
                <MenuItem active onClick={() => setMenuOpen(false)}>Активный пункт</MenuItem>
                <MenuItem onClick={() => setMenuOpen(false)}>Обычный пункт</MenuItem>
                <MenuItem tone="danger" onClick={() => setMenuOpen(false)}>Опасный пункт</MenuItem>
              </AnchoredPopover>
            </div>
          </div>
        </SectionCard>
      </div>

      <OverlaySheet open={sheetOpen} onClose={() => setSheetOpen(false)}>
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
          <Text as="h3" variant="title">Модальный лист</Text>
          <Button variant="ghost" size="sm" onClick={() => setSheetOpen(false)}>
            Закрыть
          </Button>
        </div>
        <Text variant="body">
          Единый контейнер для чтения новостей и диалогов: плавно затемняет фон, закрывается по Esc или клику снаружи.
        </Text>
      </OverlaySheet>
    </div>
  );
}
