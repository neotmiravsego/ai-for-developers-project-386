# Календарь звонков

[![hexlet-check](https://github.com/neotmiravsego/ai-for-developers-project-386/actions/workflows/hexlet-check.yml/badge.svg)](https://github.com/neotmiravsego/ai-for-developers-project-386/actions)

Разработайте совместно с ИИ сервис для бронирования календаря

Учебный проект Хекслета: https://ru.hexlet.io/programs/ai-for-developers
Как это должно работать: https://files.hexlet.app/a/2ipc5m

## Стек

- **Бэкенд:** Go (стандартный пакет `net/http`), модуль в каталоге `backend/`
- **Фронтенд:** React + TypeScript + Vite, проект в каталоге `frontend/`
- **Линтеры и форматирование:** golangci-lint, oxlint (Go, TypeScript/React), gofmt, Prettier
- **Dev-guardrails:** EditorConfig, `.gitattributes`, pre-commit хук mise
- **Инструменты:** mise (версии инструментов, задачи, фоновые процессы)
- **Контракт API (отдельная задача):** TypeSpec → OpenAPI 3.0, клиентский SDK — OpenAPI Generator (`typescript-fetch`), серверные типы и маршруты — oapi-codegen (`std-http-server`)

## Установка

<!-- Опишите установку: клонирование, зависимости, переменные окружения -->

```bash
git clone https://github.com/neotmiravsego/ai-for-developers-project-386.git
cd ai-for-developers-project-386
```

## Использование

### Бэкенд

Требования для локального запуска:

- Go 1.24 или новее
- `curl` для проверки маршрута (или браузер)

Запуск сервера:

```bash
cd backend
go run ./cmd/server
```

Сервер слушает `http://localhost:8080`. Порт можно переопределить переменной окружения `PORT`:

```bash
PORT=3000 go run ./cmd/server
```

Проверка маршрута в отдельном терминале:

```bash
curl -i http://localhost:8080/api/health
```

Ожидаемый ответ — HTTP 200 и JSON:

```
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8

{"status":"ok"}
```

Остановка сервера — `Ctrl+C` в терминале, где он запущен.

#### Тесты бэкенда

Тесты написаны на стандартном пакете `testing` и не требуют запущенного сервера — HTTP-запрос идёт к `httptest.NewServer` с тем же роутером, что использует приложение. Запуск из каталога `backend`:

```bash
go test -v ./...
```

### Фронтенд

Требования для локального запуска:

- Node.js 20.19+ или 22.12+ (требование Vite 8)
- npm (устанавливается вместе с Node.js)
- запущенный бэкенд на `http://localhost:8080` — нужен для страниц записи и панели владельца; лендинг открывается и без него

Установка зависимостей:

```bash
cd frontend
npm install
```

Запуск dev-сервера (в отдельном терминале при работающем бэкенде):

```bash
npm run dev
```

Приложение доступно по адресу `http://localhost:5173`. Запросы к `/api/*` проксируются на бэкенд (`proxy` в `frontend/vite.config.ts`), поэтому дополнительная настройка CORS не нужна.

Страницы (клиентский роутинг, прямой заход по адресу работает):

| Адрес | Что показывает |
| --- | --- |
| `/` | Лендинг сервиса с переходом к записи |
| `/book` | Запись на встречу — пока заглушка |
| `/owner` | Панель владельца — пока заглушка; входа и ссылки в интерфейсе нет |

Проверка бэкенда выполняется вне интерфейса:

```bash
curl -i http://localhost:8080/api/health
```

Production-сборка:

```bash
npm run build
```

Результат сборки — каталог `frontend/dist`. Локальный просмотр собранной версии:

```bash
npm run preview
```

### Линтеры

#### Бэкенд

Go-код проверяется [golangci-lint](https://golangci-lint.run/) v2, конфигурация — `backend/.golangci.yml`: стандартный набор (`errcheck`, `govet`, `ineffassign`, `staticcheck`, `unused`) плюс `bodyclose`, `errorlint`, `gocritic`, `misspell`, `nilerr`, `revive`, `unconvert`, `unparam`; форматирование — `gofmt` и `goimports`.

Установка (macOS):

```bash
brew install golangci-lint
```

Или официальным скриптом (Linux/macOS):

```bash
curl -sSfL https://golangci-lint.run/install.sh | sh -s -- -b $(go env GOPATH)/bin v2.16.0
```

Запуск:

```bash
cd backend
golangci-lint run ./...
```

Без установки можно запустить через Go (версия зафиксирована, но для неё может понадобиться более новый Go, чем указан в `go.mod`):

```bash
cd backend
go run github.com/golangci/golangci-lint/v2/cmd/golangci-lint@v2.16.0 run ./...
```

#### Фронтенд

TypeScript- и React-код проверяется [oxlint](https://oxc.rs/docs/guide/usage/linter), конфигурация — `frontend/.oxlintrc.json`.

```bash
cd frontend
npm run lint
```

Автоисправление найденных замечаний:

```bash
npm run lint:fix
```

## Проверки и CI

Все проверки собраны в одну команду через [mise](https://mise.jdx.dev):

```bash
mise run check
```

Задача параллельно запускает:

- `pre-commit` — проверку форматирования (`gofmt`, Prettier) и линтеры (`golangci-lint`, oxlint);
- `test:backend` — `go test ./...`;
- `build:frontend` — проверку типов и production-сборку (`tsc -b && vite build`).

Запущенные серверы для проверок не нужны.

### Подготовка окружения

Установите mise (macOS — `brew install mise`, Linux/macOS — `curl https://mise.run | sh`), затем в корне репозитория:

```bash
mise install
```

mise поставит версии из `mise.toml` (Go 1.24, Node.js 22, golangci-lint 2.16.0). Postinstall-хук сразу выполнит `mise run install`: `npm ci` во фронтенде и `go mod download` в бэкенде.

Доступные задачи:

| Команда | Что делает |
| --- | --- |
| `mise run install` | Установка зависимостей бэкенда и фронтенда |
| `mise run lint:backend` | golangci-lint по Go-коду |
| `mise run lint:frontend` | oxlint по TypeScript/React |
| `mise run format:check` | Проверка форматирования (gofmt, Prettier) |
| `mise run format:fix` | Автоисправление форматирования |
| `mise run pre-commit` | Быстрые проверки: форматирование и линтеры |
| `mise run test:backend` | Тесты бэкенда |
| `mise run build:frontend` | Production-сборка фронтенда |
| `mise run check` | Все проверки одной командой |
| `mise run hooks:install` | Установка git pre-commit хука |

### Dev-guardrails

- `.editorconfig` — единые отступы, UTF-8, LF и завершающая новая строка для всех редакторов;
- `.gitattributes` — принудительные LF-переводы строк в репозитории;
- Prettier (`frontend/.prettierrc.json`, `frontend/.prettierignore`) — проверка форматирования фронтенда, запускается в составе `format:check`;
- git pre-commit хук — перед каждым коммитом выполняет `mise run pre-commit` (форматирование + линтеры).

Хук хранится в `.git/hooks` и не попадает в репозиторий, поэтому после клонирования его нужно установить один раз:

```bash
mise run hooks:install
```

Хук вызывает `mise`, поэтому mise должен быть доступен в `PATH` (достаточно shell-активации из `mise activate`). При необходимости коммит можно сделать без хука через `git commit --no-verify`.

### Фоновые процессы

Бэкенд и фронтенд можно поднять в фоне одной командой (используются daemons mise и pitchfork; pitchfork установится автоматически при первом запуске):

```bash
mise daemons start
```

- бэкенд — `http://localhost:8080`
- фронтенд — `http://localhost:5173`

Остановка:

```bash
mise daemons stop
```

### GitHub Actions

`.github/workflows/checks.yml` запускает `mise run check` на каждый push в любую ветку: `jdx/mise-action` устанавливает инструменты из `mise.toml` (вместе с зависимостями через postinstall-хук), после чего выполняется единая команда проверок.

Workflow Хекслета `.github/workflows/hexlet-check.yml` не изменялся.

## Коммиты

Сообщения коммитов — в формате [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): описание`, например `feat(backend): add health endpoint`, `fix(frontend): handle offline backend`, `docs: update README`. Допустимые типы: `feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `ci`.

---

<details>
<summary>Автоматические тесты Хекслета</summary>

Тесты запускаются на каждый коммит. За запуск отвечает файл `.github/workflows/hexlet-check.yml` — не удаляйте и не переименовывайте ни его, ни репозиторий.

</details>

## О Хекслете

[Хекслет](https://ru.hexlet.io/) — школа программирования: авторские программы обучения с практикой, поддержкой наставников и реальными проектами, которые остаются в резюме. Этот репозиторий — один из таких проектов.

# О Проекте

Сценарий :
	Владелец создаёт тип встречи «Знакомство», указывает описание и длительность 30 минут. Гость открывает каталог, выбирает «Знакомство», день в ближайшие 14 календарных дней и свободное время. После подтверждения он видит дату и время звонка. Запись появляется в общем списке предстоящих встреч владельца. Этот интервал становится недоступен для всех типов встреч.

Правила валидации
	Слот длится столько, сколько выбранный тип встречи.
	Одно и то же время нельзя занять дважды, даже разными типами 	 встреч.
