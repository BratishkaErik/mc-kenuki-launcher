# KenukiMC Launcher — Архитектура и принципы (для разработчиков и ИИ-агентов)

## 1. Организация кода: Feature-Based DDD + Unidirectional Data Flow (UDF)

Фронтенд (`src/`) сгруппирован **по бизнес-доменам**, а не по техническим слоям (`components/`, `hooks/`):

* **`src/features/auth/`** — авторизация Kenuki ID (`useAuth.ts`), экран входа (`LoginView.tsx`), отображение скина/головы (`SkinHead.tsx`).
* **`src/features/server/`** — статус `mc.kenuki.dev`, список игроков онлайн, новости/релизы (`useServerFeed.ts`, `ServerDashboard.tsx`).
* **`src/features/launch/`** — подготовка клиента, запуск игры, прогресс, ошибки и поповер деталей (`useLaunch.ts`, `LaunchDock.tsx`).
* **`src/features/settings/`** — ОЗУ, тема / «Живые сутки», язык (`i18n`), трей, отдельное окно (`useSettings.ts`, `SettingsView.tsx`).
* **`src/features/shell/`** — рамка окна (`Titlebar.tsx`), фон (`Atmosphere.tsx`), десктопная гигиена (`useDesktopHygiene.ts`), автообновление (`useLauncherUpdate.ts`).
* **`src/features/dev/`** — изолированный симулятор состояний (`DevSimulator.tsx`, `useDevOverrides.ts`), не проникающий внутрь UI-компонентов.
* **`src/config.ts`** — единый источник URL-ов (`SITE_HOST`, `API_URL`, `BLUEMAP_URL`, `PROFILE_URL`).

**Правило отношений (как в Compose / MVVM):**
* **View-компоненты** (`*View.tsx`, `ServerDashboard.tsx`, `LaunchDock.tsx`) не вызывают `invoke()`, `fetch()` и `DevSimulator` напрямую — они принимают готовый `state` и отдают `callbacks` наверх.
* **Хуки-модели** (`use*.ts`) инкапсулируют побочные эффекты, таймеры, Tauri-события и `BroadcastChannel`.

---

## 2. Rust-бэкенд (`src-tauri/src/`)

* `models.rs` — конфиг, DTO контракта (`LauncherSession`, `ProgressEvent`, `make_tasks`), прогресс/внимание панели задач Windows (`emit_progress`, `set_taskbar_error`).
* `auth.rs` — PKCE SSO через локальный loopback `127.0.0.1:0` + `sso.kenuki.dev` и обновление профиля.
* `java.rs` — загрузка/распаковка Adoptium Java 21 (`javaw.exe` на Windows).
* `installer.rs` — установка NeoForge и дозагрузка ванильных ассетов.
* `sync.rs` — параллельная синхронизация (4 воркера) с проверкой SHA-256 и отчётом активных потоков.
* `mc_defaults.rs` — безопасное создание стартовых `options.txt` и NBT `servers.dat` при первом запуске без перезаписи пользовательских настроек.
* `launch.rs` — сборка аргументов JVM/NeoForge, перенаправление логов в `logs/latest-game.log`, мониторинг выхода + `request_user_attention`.
* `lib.rs` — Tauri-команды, `single-instance`, системный трей, `rust-i18n` и тихий автоапдейтер Windows (`/S` + перезапуск).

---

## 3. Ключевые UX-инварианты (не ломать при доработках)

1. **Никаких точек-разделителей (`·`)** в метриках и статусах — используем отступы, вертикальные разделители или иконки, все числовые метрики с `tabular-nums`.
2. **Без UAC при установке и обновлении:** `installMode: "currentUser"` + тихий NSIS `/S` в `download_and_run_update`.
3. **Десктопная гигиена:** `user-select: none` глобально (`.select-text` только на ошибках, путях, UUID и тексте новостей), отключённое контекстное меню браузера в продакшене (`Shift+ПКМ` в `DEV`).
4. **Три окна и синхронизация:** `main`, `settings-window` (`/?settings=1`), `dev-simulator` (`/?dev=1`). Все новые окна должны быть прописаны в `src-tauri/capabilities/default.json`.
5. **Обновления в `DEV`:** при `import.meta.env.DEV` автопроверка обновлений молчит; для проверки UI используйте **Dev Simulator (`Ctrl+Shift+D`) → 8. Доступно обновление**.
6. **Локализация:** только через JSON-словари (`src/locales/*.json` для `react-i18next`, `src-tauri/locales/*.json` для `rust-i18n`).
