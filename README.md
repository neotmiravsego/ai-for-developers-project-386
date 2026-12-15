# Календарь звонков

[![hexlet-check](https://github.com/neotmiravsego/ai-for-developers-project-386/actions/workflows/hexlet-check.yml/badge.svg)](https://github.com/neotmiravsego/ai-for-developers-project-386/actions)

Сервис бронирования календаря одного владельца. Владелец публикует типы встреч, а гость выбирает тип, день и свободное время без регистрации.

Учебный проект Хекслета: https://ru.hexlet.io/programs/ai-for-developers

## Стек

- Go 1.24.13 и стандартный `net/http`, модуль — `backend/`.
- React 19, TypeScript и Vite 8, приложение — `frontend/`.
- SQLite через `modernc.org/sqlite` v1.46.0, без cgo.
- Design First: TypeSpec 1.19.0 → OpenAPI 3.0.0 → `@hey-api/openapi-ts` 0.99.0 и `oapi-codegen` v2.7.0 (`std-http-server`, `strict-server`, runtime v1.8.0).
- Playwright 1.58.2 и Chromium для браузерных E2E.
- mise управляет версиями инструментов, командами и dev-серверами.

## Установка

Требуется [mise](https://mise.jdx.dev). Из корня репозитория:

```bash
mise install
```

`mise install` и его postinstall-хук выполняют `mise run install`: ставят зависимости backend, frontend, contract и e2e, а также Chromium. Системные зависимости Chromium в Linux CI устанавливаются отдельно.

## Запуск

```bash
mise daemons start
```

- backend: http://localhost:8080
- frontend: http://localhost:5173

Остановка фоновых процессов:

```bash
mise daemons stop
```

Можно запустить backend вручную:

```bash
cd backend
go run ./cmd/server
```

Переменные окружения:

| Переменная | Значение по умолчанию | Назначение |
| --- | --- | --- |
| `PORT` | `8080` | Порт backend |
| `DB_PATH` | `data/calendar.db` | Файл SQLite относительно рабочего каталога backend |
| `VITE_API_TARGET` | `http://localhost:8080` | Цель proxy `/api` у Vite; нужна только для изолированных запусков |

Рабочая БД не заполняется демоданными. Фронтенд обращается к относительному `/api`, CORS не требуется.

## API

Сейчас реализованы только две операции; заглушек остальных операций нет.

### `GET /api/health`

```bash
curl -i http://localhost:8080/api/health
```

Ответ: `200`, `Content-Type: application/json; charset=utf-8`, тело `{"status":"ok"}`.

### `GET /api/meeting-types`

На чистой БД:

```bash
curl -i http://localhost:8080/api/meeting-types
```

Ответ: `200`, `Content-Type: application/json; charset=utf-8`, тело `{"items":[]}`. Каталог сортируется по внутренним `createdAt ASC, id ASC`; `createdAt` в ответ не входит.

Неизвестный маршрут возвращает JSON `404 not_found`, неподдерживаемый метод — JSON `405 method_not_allowed` с `Allow`. Техническая ошибка возвращает `500 internal_error` без SQL, stack trace и внутренних деталей.

## Design First и генерация

Источник истины API — `contract/src/main.tsp`. Цепочка воспроизводится одной командой:

```bash
mise run generate
```

Сгенерированные артефакты коммитятся, но **не редактируются вручную**:

- `contract/openapi.yaml`;
- `backend/internal/api/api.gen.go`;
- `frontend/src/api/generated/`.

После изменения TypeSpec или конфигурации генераторов нужно выполнить `mise run generate` и закоммитить все изменения. `mise run contract:check` выполняет полную генерацию во временной копии и сравнивает содержимое всех генерируемых путей, включая изменённые, новые и удалённые файлы. Рабочее дерево и Git index при этом не используются и не изменяются.

Frontend использует сгенерированную `listMeetingTypes` из SDK. `frontend/src/api/runtime.ts` задаёт `baseUrl: ""` и `throwOnError: false`; `frontend/src/api/client.ts` извлекает результат и различает HTTP-, сетевые и неожиданные ответы. Рукописные DTO, `fetch` и дублирующие API-клиенты запрещены.

## Страницы

| Адрес | Поведение |
| --- | --- |
| `/` | Лендинг без API-вызовов |
| `/book` | Каталог типов: загрузка, ошибка с повтором, пустой и заполненный список |
| `/owner` | Панель владельца; операции следующих тикетов здесь не имитируются |
| остальные | Страница 404 |

## Команды

| Команда | Что делает |
| --- | --- |
| `mise run install` | Устанавливает все зависимости и Chromium |
| `mise run generate` | TypeSpec → OpenAPI → SDK + Go-артефакты |
| `mise run contract:check` | Проверяет воспроизводимость без изменения worktree |
| `mise run check` | Полная обязательная проверка, включая E2E |
| `mise run pre-commit` | Форматирование и линтеры без генерации и браузера |
| `mise run format:check` | gofmt и Prettier |
| `mise run format:fix` | Автоформатирование рукописного кода и генерируемого Go-файла |
| `mise run lint:backend` | golangci-lint; узкое исключение только для `api.gen.go` |
| `mise run lint:frontend` | oxlint для frontend и рукописного E2E; SDK исключён |
| `mise run test:backend` | Доменные/интеграционные/HTTP Go-тесты через `go test ./...` |
| `mise run build:frontend` | `tsc -b` и production-сборка, включая SDK |
| `mise run typecheck:e2e` | Строгая проверка отдельного E2E-пакета |
| `mise run test:e2e` | Chromium + реальные Go/Vite + временная SQLite |
| `mise run hooks:install` | Устанавливает git pre-commit хук |

Порядок `mise run check`: сначала последовательно `contract:check`; затем параллельно `pre-commit`, `typecheck:e2e`, `test:backend`, `build:frontend`; после их успеха — `test:e2e`. Браузер командой `check` не скачивается.

## Тестирование

Уровни, изоляция, диагностика и mutation-процедуры описаны в [docs/testing.md](docs/testing.md). Запущенные пользовательские серверы для проверок не нужны: E2E использует порты `18080`/`15173` и не переиспользует чужие процессы.

## CI

`.github/workflows/checks.yml` устанавливает инструменты через mise, ставит Linux-зависимости Chromium и запускает тот же `mise run check`. Trace и screenshots E2E загружаются как артефакты только при падении. `.github/workflows/hexlet-check.yml` не изменяется. Release-please в этом тикете не настраивается.

## Коммиты

Используются Conventional Commits: `type(scope): описание`. Коммит реализации содержит ссылку на тикет в конце заголовка, например `feat(contract): implement meeting type catalog (#18)`.

# О Проекте

Сценарий: владелец создаёт тип встречи «Знакомство», указывает описание и длительность 30 минут. Гость открывает каталог, выбирает «Знакомство», день в ближайшие 14 календарных дней и свободное время. После подтверждения он видит дату и время звонка. Запись появляется в общем списке предстоящих встреч владельца. Этот интервал становится недоступен для всех типов встреч.

Правила валидации:

- слот длится столько, сколько выбранный тип встречи;
- одно и то же время нельзя занять дважды, даже разными типами встреч.
