# AGENTS.md

«Календарь звонков»: Go-бэкенд в `backend/`, React + TypeScript + Vite во `frontend/`. Инструменты и задачи — mise (`mise.toml`), ручной запуск — `README.md`.

## Команды

- `mise install` — Go 1.24.13, Node 22.24.0, golangci-lint 2.16.0 и зависимости (postinstall-хук).
- `mise run check` — все проверки: формат, линтеры, тесты, production-сборка. Это же выполняет CI.
- `mise run lint:backend`, `mise run lint:frontend`, `mise run test:backend` — по отдельности.
- `mise run format:fix` — gofmt и Prettier.
- `mise run hooks:install` — git pre-commit хук (в репозитории не хранится).
- `mise daemons start|stop` — бэкенд на `:8080`, фронтенд на `:5173`.
- Один тест: `cd backend && go test -run TestHealthEndpoint ./internal/httpapi`. Из корня `go test ./...` не работает — там нет `go.mod`.
- Отдельного typecheck нет: `npm run build` включает `tsc -b`.

## Устройство

- `backend/` — отдельный Go-модуль. `cmd/server/main.go` — entrypoint (порт из `PORT`, по умолчанию 8080); `internal/httpapi/router.go` — `NewRouter()`, единственное место регистрации маршрутов; `internal/httpapi/health.go` — `GET /api/health`; тест поднимает `httptest.NewServer(NewRouter())`, запущенный сервер ему не нужен.
- `frontend/` — Vite 8, React 19 и `react-router` 8; dev-сервер на 5173 проксирует `/api` на `http://localhost:8080`. Маршруты объявлены в `src/App.tsx`: `/` — лендинг, `/book` — запись, `/owner` — панель владельца, остальное — 404; общий макет — `src/AppLayout.tsx`, страницы — `src/pages/`. SDK пока нет: запросы к API пишутся руками.

## Правила

- Коммиты — Conventional Commits: `type(scope): описание`, например `feat(backend): add health endpoint`, `chore: pin tool versions`, `docs: update README`. Типы: `feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `ci`.
- Каждый коммит реализации должен содержать ссылку на соответствующий тикет GitHub Issues в конце заголовка в формате `(#NN)`. Например: `feat(booking): создать бронирование свободного слота (#21)`. Правило распространяется на все коммиты реализации функциональных и инфраструктурных тикетов спецификации. При объединении изменений необходимо сохранять связь коммита с тикетом.
- Реализация одной спецификации собирается в единой интеграционной ветке согласно `/implement-spec`.
- Исполнители работают в изолированных worktree.
- Итоговая интеграция должна сохранять ссылки на тикеты реализации в истории Git.
- Маршруты регистрируются паттерном с методом (Go 1.22+): `mux.HandleFunc("GET /api/health", ...)`; новый маршрут — в `NewRouter()`.
- Неиспользуемый `*http.Request` — `_`, комментарий пакета обязателен (включая `package main`) — этого требует revive.
- `.github/workflows/hexlet-check.yml` не редактировать; проверки добавлять в задачи mise, а не в `checks.yml`.
- `golangci-lint` — бинарник из mise; `go run ...@v2.16.0` тянет Go ≥1.26.
- CORS нет: фронтенд обращается только по относительному `/api`.

## Agent skills

### Issue tracker

Issues and specs live in the GitHub Issues of `neotmiravsego/ai-for-developers-project-386`; use the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The default five-role vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` plus `docs/adr/` at the repo root. See `docs/agents/domain.md`.
