# AGENTS.md

«Календарь звонков»: Go-бэкенд в `backend/`, React + TypeScript + Vite во `frontend/`. TypeSpec-контракт — `contract/`, браузерные тесты — `e2e/`. Инструменты и задачи — mise (`mise.toml`), ручной запуск — `README.md`, тестирование — `docs/testing.md`.

## Команды

- `mise install` — Go 1.24.13, Node 22.24.0, golangci-lint 2.16.0 и зависимости (postinstall-хук).
- `mise run install` — зависимости backend/frontend/contract/e2e и Chromium.
- `mise run generate` — TypeSpec → OpenAPI 3.0.0 → TypeScript SDK + Go-артефакты.
- `mise run contract:check` — полная генерация во временной копии и сравнение всех генерируемых файлов без Git index и изменений worktree.
- `mise run check` — последовательно `contract:check`; параллельно `pre-commit`, `typecheck:e2e`, `test:backend`, `build:frontend`; затем `test:e2e`.
- `mise run format:fix` — gofmt и Prettier.
- `mise daemons start|stop` — бэкенд на `:8080`, фронтенд на `:5173`.
- Один Go-тест: `cd backend && go test -run TestHealthEndpoint ./internal/httpapi`. Из корня `go test ./...` не работает — там нет `go.mod`.
- Отдельного frontend typecheck нет: `npm run build` включает `tsc -b`; E2E проверяется через `mise run typecheck:e2e`.

## Design First

Источник истины API — `contract/src/main.tsp`. Одновременно с появлением генерации фиксируются пути артефактов:

- `contract/openapi.yaml`;
- `backend/internal/api/api.gen.go`;
- `frontend/src/api/generated/`.

**Ручное редактирование всех трёх путей запрещено.** Меняются только TypeSpec и конфигурации генераторов, затем выполняется `mise run generate`. Генерируемый Go-файл участвует в gofmt/сборке/тестах и исключён только из golangci-lint. SDK участвует в `tsc -b`/production-сборке и исключён только из Prettier/oxlint. Настройки TypeScript не ослабляются.

В TypeSpec-срезе #18 только `getHealth` и `listMeetingTypes`, модели `HealthStatus`, `MeetingType`, `MeetingTypeList`, `ApiError`, `ApiErrorCode`. Не добавлять заглушки остальных операций. Ручная регистрация `GET /api/health` удалена: маршруты создаются сгенерированным `HandlerFromMux`, операции реализуют `StrictServerInterface`.

## Устройство

- `backend/cmd/server/main.go` — entrypoint: `PORT` (по умолчанию 8080), `DB_PATH` (по умолчанию `data/calendar.db`), открытие SQLite и сборка приложения.
- `backend/internal/httpapi/router.go` — `NewRouter(dependencies) http.Handler`, единственная точка сборки маршрутизации и внешней JSON-обёртки.
- `backend/internal/domain/` — доменные типы и интерфейсы, независимые от HTTP/SQLite/сгенерированного кода.
- `backend/internal/storage/` — SQLite `modernc.org/sqlite` v1.46.0; схема применяется идемпотентно, рабочих демоданных нет.
- `backend/cmd/testfixture` — отдельный Go-helper только для явно переданной тестовой БД; production HTTP-эндпоинтов для фикстур нет.
- `frontend/src/api/runtime.ts` — `baseUrl: ""`, `throwOnError: false`; пути OpenAPI уже содержат `/api`, поэтому `/api/api` недопустимо.
- `frontend/src/api/client.ts` — вызовы сгенерированного SDK, `unwrap`, `ApiClientError`. Ручные DTO, `fetch`, `XMLHttpRequest` и дублирующие API-клиенты запрещены.
- `frontend/src/pages/BookPage.tsx` — каталог через `listMeetingTypes`; лендинг API не вызывает.
- `frontend/vite.config.ts` — dev-proxy `/api`; `VITE_API_TARGET` позволяет E2E выбрать изолированный backend.
- `e2e/` — самостоятельные package-lock и strict/noEmit tsconfig, Chromium, один worker, реальные Go/Vite и временная SQLite.

## Правила

- Коммиты — Conventional Commits: `type(scope): описание`. Типы: `feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `ci`.
- Каждый коммит реализации содержит ссылку на тикет в конце заголовка `(#NN)`. История не переписывается, интеграция без squash.
- Реализация спецификации собирается в общей интеграционной ветке; исполнители работают в изолированных worktree.
- Неиспользуемый `*http.Request` — `_`, комментарий пакета обязателен (включая `package main`) — этого требует revive.
- `.github/workflows/hexlet-check.yml` не редактировать; общие проверки — `.github/workflows/checks.yml` и задачи mise.
- Закреплённые версии не обновлять без блокера. `golangci-lint` — бинарник из mise; `go run ...@v2.16.0` тянет Go ≥1.26. SQLite и oapi-codegen обновляются только согласованно с Go.
- CORS нет: фронтенд обращается только по относительному `/api`.
- Не использовать рабочую БД в тестах, не останавливать пользовательские серверы, не добавлять production-демоданные или служебные HTTP-эндпоинты.
- Release-please настраивается отдельным тикетом, не в #18.

## Agent skills

### Issue tracker

Issues and specs live in the GitHub Issues of `neotmiravsego/ai-for-developers-project-386`; use the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The default five-role vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` plus `docs/adr/` at the repo root. See `docs/agents/domain.md`.
