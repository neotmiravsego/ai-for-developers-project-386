# Исследование: инструменты Design First

Тикет wayfinder: #12. Дата проверки: 2026-12-14. База: `main` @ `8fab522`.
Ветка: `research/design-first-tools` (не мержится).

## Краткий вывод

Цепочка **TypeSpec 1.19.0 → OpenAPI 3.0.0 → OpenAPI Generator 7.28.0 (`typescript-fetch`) → oapi-codegen 2.7.0 (`std-http-server` + `strict-server`)** работоспособна на закреплённых в репозитории Go 1.24.13 и Node 22.24.0, но с тремя ограничениями:

1. **oapi-codegen нужно держать на `v2.7.0`**: `v2.8.x` требует Go 1.25, `v2.9.0` — Go 1.26. Сгенерированный код требует `github.com/oapi-codegen/runtime`; последняя версия, совместимая с Go 1.24, — `v1.8.0` (`v1.9.0+` требуют Go 1.26). Это тот же класс ограничения, что уже зафиксирован для SQLite в ADR 0002.
2. **OpenAPI Generator требует Java 11+** и скачивает JAR в `node_modules`; в `mise.toml` нужно добавить JDK (например, `java = "temurin-21"`), а версию генератора 7.28.0 закрепить в `openapitools.json`.
3. **Сгенерированный `typescript-fetch` SDK из коробки не проходит текущий `tsc -b` фронтенда**: `erasableSyntaxOnly: true` падает на parameter properties в `runtime.ts`, а `noUnusedLocals`/`noUnusedParameters` — на неиспользуемых импортах и параметре `ignoreDiscriminator`. Нужен отдельный tsconfig/пакет для SDK, ослабление флагов или постобработка. Prettier также находит расхождения в 17 файлах SDK. Кроме того, без `servers` (и даже с `@server("/", ...)`) SDK генерирует `BASE_PATH = "http://localhost"`, поэтому в браузере нужно явно передавать `basePath: ""`, иначе запросы уйдут мимо Vite-прокси `/api`.

`std-http-server` от oapi-codegen **не конфликтует** с `NewRouter()` и паттернами Go 1.22+: он генерирует `m.HandleFunc(http.MethodGet+" "+options.BaseURL+"/api/...", ...)` и умеет дописывать маршруты в переданный `*http.ServeMux`. Но генерация **заменяет ручную регистрацию** маршрутов из контракта; `NewRouter()` остаётся местом сборки mux и реализации `ServerInterface`/`StrictServerInterface`. Дефолтные обработчики ошибок oapi-codegen пишут `text/plain`, поэтому формат `{"code","message","fields"}` нужно обеспечить своими `ErrorHandlerFunc` / `RequestErrorHandlerFunc` / `ResponseErrorHandlerFunc` и типизированными ответами.

---

## 1. Инструменты, версии и совместимость

Проверено 2026-12-14 по npm registry, GitHub Releases, `go.mod` тегов и практическим прогоном в песочнице.

| Компонент | Версия | Совместимость | Источник / примечание |
| --- | --- | --- | --- |
| `@typespec/compiler` | `1.19.0` | Node `>=22.0.0` — подходит к Node 22.24.0 | npm metadata `engines`; компиляция проверена под Node 22.24.0 |
| `@typespec/http` | `1.19.0` | peer к compiler `^1.19.0` | npm metadata |
| `@typespec/openapi3` | `1.19.0` | peer к compiler/http `^1.19.0`; по умолчанию эмитит OpenAPI `3.0.0` | [README emitter](https://github.com/microsoft/typespec/blob/main/packages/openapi3/README.md), опция `openapi-versions` |
| `@openapitools/openapi-generator-cli` | `2.44.1` | Node `>=22.0.0`; проверено под Node 22.24.0; **нужен Java 11+** | [README CLI](https://github.com/OpenAPITools/openapi-generator-cli/blob/master/apps/generator-cli/src/README.md), npm metadata |
| OpenAPI Generator (JAR, `typescript-fetch`) | `7.28.0` | последний релиз на 2026-12-14; закрепляется в `openapitools.json` | [release v7.28.0](https://github.com/OpenAPITools/openapi-generator/releases/tag/v7.28.0) |
| `oapi-codegen` | **`2.7.0`** | требует Go ≥ 1.24.4 для сборки/запуска; подходит под Go 1.24.13 | [v2.7.0](https://github.com/oapi-codegen/oapi-codegen/releases/tag/v2.7.0), `go.mod` v2.7.0: `go 1.24.3`; проверено сборкой под Go 1.24.13 |
| `oapi-codegen` | `2.8.0`–`2.8.2` | **не подходит**: Go 1.25 (`go.mod` `go 1.25.0`) | `go.mod` тега v2.8.0 |
| `oapi-codegen` | `2.9.0` | **не подходит**: Go 1.26 | release notes v2.9.0, `go.mod` v2.9.0 |
| `github.com/oapi-codegen/runtime` | **`v1.8.0`** | последняя версия с Go 1.24 (`go.mod` `go 1.24.0`); `v1.9.0+` требуют Go 1.26 | `go.mod` тегов v1.8.0/v1.9.0; сгенерированный код v2.7.0 требует runtime ≥ v1.4.0 |
| Java | 11+ (локально проверено на JDK 18; в mise — `java = "temurin-21"`) | нужен `java` в `PATH`; JAR качается в `node_modules/@openapitools/openapi-generator-cli/versions/7.28.0.jar` | README CLI; JAR не коммитится |
| mise | `2026.12.6` | поддерживает go/npm backends, java, задачи | [go backend](https://mise.jdx.dev/dev-tools/backends/go.html), [java](https://mise.jdx.dev/lang/java.html), [tasks](https://mise.jdx.dev/tasks/task-configuration.html) |

Практическая проверка: в изолированном каталоге сгенерированы OpenAPI, Go-код и TS SDK по форме API из #2. Go-код собран под **Go 1.24.13** с runtime `v1.8.0`; TypeSpec скомпилирован под **Node 22.24.0**; `openapi-generator-cli` 7.28.0 запущен под Node 22.24.0 и Java 18. `tsc` 7.0.2 из `frontend/node_modules` компилирует SDK без строгих флагов фронтенда, но с флагами `frontend/tsconfig.app.json` даёт ошибки (см. раздел 5).

Важно: `oapi-codegen` v2.7.0 поддерживает OpenAPI 3.0 (OpenAPI 3.1 появилась в v2.8), а TypeSpec по умолчанию эмитит именно `3.0.0` — это совпадает с README и не требует обходных путей.

---

## 2. Запуск одной командой через mise, артефакты и коммит

### Предлагаемая раскладка

Репозиторий сейчас не имеет `contract/` и корневого `package.json`. Контракт удобно вынести отдельным npm-пакетом, чтобы не смешивать зависимости TypeSpec с `frontend/package.json`:

```text
contract/
  package.json                 # @typespec/* 1.19.0, @openapitools/openapi-generator-cli 2.44.1
  package-lock.json            # коммитится
  tspconfig.yaml               # настройки эмиттера OpenAPI
  main.tsp                     # (и модели/интерфейсы) — источник правды
  openapitools.json            # пин generator-cli 7.28.0 — коммитится
  openapi.yaml                 # генерируется TypeSpec — коммитится
  oapi-codegen.yaml            # конфиг генерации Go
  .gitignore                   # node_modules/ (или корневой .gitignore)
backend/internal/api/
  api.gen.go                   # генерируется oapi-codegen — коммитится
frontend/ (или отдельный пакет SDK — см. раздел 5)
  .../generated/               # сгенерированный TS SDK — коммитится
```

`oapi-codegen` кладёт одиночный файл в один Go-пакет; отдельный `backend/internal/api` package `api` не смешивается с рукописным `backend/internal/httpapi` и проще исключается из линтеров.

### Закрепление инструментов

В `mise.toml` (по аналогии с существующими `go`, `node`, `golangci-lint`):

```toml
[tools]
go = "1.24.13"
node = "22.24.0"
golangci-lint = "2.16.0"
java = "temurin-21"
"go:github.com/oapi-codegen/oapi-codegen/v2/cmd/oapi-codegen" = "2.7.0"
```

- `go:` backend mise ставит бинарник `oapi-codegen` через `go install`, используя Go из `mise.toml` ([документация go backend](https://mise.jdx.dev/dev-tools/backends/go.html)); версия `2.7.0` есть в `mise ls-remote go:github.com/oapi-codegen/oapi-codegen/v2/cmd/oapi-codegen`. Альтернатива — директива `tool` в `backend/go.mod` (Go 1.24 `go get -tool ...@v2.7.0`, вызов `go tool oapi-codegen ...`), но она добавляет генератор и его транзитивные зависимости в `go.mod`/`go.sum` бэкенда.
- TypeSpec и OpenAPI Generator живут в `contract/package.json` с точными версиями (не `^`), `contract/package-lock.json` коммитится.
- JDK через `java = "temurin-21"` (или `temurin-25`) нужен для OpenAPI Generator; без него `openapi-generator-cli` падает на `java`.

### Задачи mise

`mise run generate` должна выполнять шаги **последовательно** (в `mise.toml` `depends` у задач идут параллельно — в текущем `check` это явно так; генерацию лучше собрать в одном `run` со `set -e`):

```toml
[tasks.install]
run = "cd frontend && npm ci && cd ../backend && go mod download && cd ../contract && npm ci"

[tasks.generate]
description = "Generate OpenAPI, Go server/types and TypeScript SDK from TypeSpec"
run = '''
set -e
cd contract
npx tsp compile . --config tspconfig.yaml
npx openapi-generator-cli generate -i openapi.yaml -g typescript-fetch -o ../frontend/src/api/generated \
  --additional-properties=...
oapi-codegen -config oapi-codegen.yaml openapi.yaml
'''
```

Команды в примере условные: точные пути и опции ниже. `mise run check` / CI должны вызывать генерацию и проверять чистоту дерева:

```sh
mise run generate
git diff --exit-code -- contract/openapi.yaml backend/internal/api/api.gen.go frontend/src/api/generated
git status --porcelain --untracked-files=all
```

Это же согласуется с `jdx/mise-action@v5` в `.github/workflows/checks.yml`: postinstall-хук mise выполнит `mise run install` (важно добавить `npm ci` в `contract`), а `mise run check` — генерацию и diff-проверку.

### Что генерируется и что коммитится

| Артефакт | Где | Коммитить? |
| --- | --- | --- |
| `openapi.yaml` | `contract/openapi.yaml` | **Да** — результат TypeSpec, вход для обоих генераторов; diff на ревью |
| Go-типы, интерфейсы, роутер | `backend/internal/api/api.gen.go` | **Да** — oapi-codegen прямо рекомендует коммитить generated code и проверять актуальность в CI ([FAQ](https://github.com/oapi-codegen/oapi-codegen/blob/v2.7.0/README.md#should-i-commit-the-generated-code)) |
| TS SDK (`src/apis`, `src/models`, `runtime.ts`, `index.ts`) | выбранный каталог SDK | **Да** — иначе `npm ci` в CI не соберёт фронтенд без генерации; diff ловит дрейф |
| `contract/node_modules/`, JAR в `node_modules/.../versions/7.28.0.jar`, `frontend/node_modules/` | — | **Нет** |
| `backend/data/`, `frontend/dist/` | — | **Нет** |
| Рукописные хендлеры, `NewRouter()`, middleware, обёртки ошибок | `backend/internal/httpapi/` | **Да**, в отдельных файлах, не в `*.gen.go` |

Примечание: сейчас в репозитории нет корневого `.gitignore`, есть только `frontend/.gitignore`; для `contract/node_modules` понадобится собственный `contract/.gitignore` или корневой `.gitignore`.

---

## 3. Настройки генерации под текущий стиль API

### TypeSpec

- `tspconfig.yaml`: `emit: ["@typespec/openapi3"]`, `emitter-output-dir` и `output-file`, `openapi-versions: ["3.0.0"]` (явно, чтобы не уехать на 3.1 при обновлении). `emitter-output-dir` интерполирует `{project-root}`; `output-file: openapi.yaml`. ([README emitter](https://github.com/microsoft/typespec/blob/main/packages/openapi3/README.md))
- **camelCase**: имена свойств в TypeSpec задаются сразу в camelCase (`durationMinutes`, `meetingTypeId`, `nextCursor`), эмиттер сохраняет их в JSON Schema как есть. Проверено: в OpenAPI получаются ровно `durationMinutes`, `meetingTypeId`, `nextCursor`.
- **operationId**: по умолчанию у операций внутри interface получается `Interface_operation` (в эксперименте — `Bookings_createBooking`, `MeetingTypes_getAvailability`), из-за чего oapi-codegen даёт методы `BookingsCreateBooking`, а TS SDK — `bookingsCreateBooking`. Для стабильных имён лучше явно расставить `@operationId("createBooking")` / `@operationId("listPastBookings")` (или настроить `operation-id-strategy: explicit-only`), иначе переименование TypeSpec-интерфейса меняет публичные имена Go и TS.
- **nullable `nextCursor`**: `nextCursor: string | null` в TypeSpec → в OpenAPI 3.0.0 `required: [items, nextCursor]` и `type: string, nullable: true` (проверено). В oapi-codegen это даёт `NextCursor *string \`json:"nextCursor"\`` без `omitempty` (nil сериализуется как `null`), в TS SDK — `nextCursor: string | null`.
- **даты**: `offsetDateTime` → `format: date-time`; `plainDate` → `format: date`. В Go oapi-codegen маппит `date-time` в `time.Time`, `date` в `openapi_types.Date` (пакет `github.com/oapi-codegen/runtime/types`). В TS при `dateLibrary=string` оба остаются строками — это важно, потому что API отдаёт `2026-12-13T10:00:00+03:00` и `2026-12-13`, а дефолтный `dateLibrary=date` превращает их в JS `Date` и теряет исходный оффсет/формат.
- **ошибки**: модель `ApiError { code: string; message: string; fields?: Record<string>; }` с `@error`; в операциях перечислять статусы `| { @statusCode statusCode: 422; @body body: ApiError }` и т.п. `@error` сам по себе не создаёт response — статусы всё равно перечисляются в сигнатуре операции (это видно в [примере TypeSpec](https://github.com/microsoft/typespec/blob/main/website/src/content/docs/docs/getting-started/getting-started-rest/03-handling-errors.md)).
- **мелочь**: в TypeSpec 1.19 `@service` принимает только `title` (`ServiceDetails` в `@typespec/compiler`), `info.version` в OpenAPI получился `0.0.0`. Если версия контракта нужна в `info`, её надо настраивать отдельно (через `@typespec/versioning`/эмиттер) — в текущей задаче не критично.

### OpenAPI Generator (`typescript-fetch`)

`openapitools.json`:

```json
{
  "$schema": "node_modules/@openapitools/openapi-generator-cli/config.schema.json",
  "spaces": 2,
  "generator-cli": {
    "version": "7.28.0"
  }
}
```

Опции генератора ([docs v7.28.0](https://github.com/OpenAPITools/openapi-generator/blob/v7.28.0/docs/generators/typescript-fetch.md)):

```text
-g typescript-fetch
--additional-properties=npmName=calendar-api,npmVersion=0.0.0,supportsES6=true,useSingleRequestParameter=true,modelPropertyNaming=camelCase,paramNaming=camelCase,stringEnums=true,dateLibrary=string
```

- `modelPropertyNaming=camelCase`, `paramNaming=camelCase` — дефолты, но лучше зафиксировать явно.
- `dateLibrary=string` — см. выше про сохранение оффсета и `date`.
- `stringEnums=true` — на случай появления enum-кодов ошибок.
- `useSingleRequestParameter=true` — дефолт; методы получают один объект параметров.
- `withoutRuntimeChecks` — можно включить, если не нужны проверки `instanceOf*`; на совместимость с tsconfig не влияет.
- Сгенерированные `docs/`, `package.json`, `tsconfig*.json`, `.openapi-generator/` — служебные. Если оставлять только исходники SDK, их надо либо не коммитить и удалять в задаче генерации, либо коммитить целиком и не использовать их `package.json` (там `typescript: ^4 || ^5`, а в проекте TS 7.0.2).
- Генератор бросает `runtime.ResponseError` с сырым `Response` на любой не-2xx; типизированного исключения с `ApiError` нет — фронту нужно парсить `await err.response.json()` вручную (или обернуть в своём клиенте).
- `--global-property apiTests=false,modelTests=false,apiDocs=false,modelDocs=false` убирает тесты/доки, если они не нужны ([usage](https://github.com/OpenAPITools/openapi-generator/blob/v7.28.0/docs/customization.md)).

### oapi-codegen

`contract/oapi-codegen.yaml`:

```yaml
package: api
output: ../backend/internal/api/api.gen.go   # путь относительно CWD, не конфига
generate:
  models: true
  std-http-server: true
  strict-server: true
output-options:
  nullable-type: false
```

- `std-http-server: true` + `strict-server: true`: strict-режим даёт типизированные `RequestObject`/`ResponseObject` и автоматический маппинг статусов/`Content-Type`/JSON; `std-http-server` обязателен как транспорт для strict ([README v2.7.0](https://github.com/oapi-codegen/oapi-codegen/blob/v2.7.0/README.md#strict-server)).
- **camelCase**: JSON-теги берутся из OpenAPI как есть (`meetingTypeId`, `durationMinutes`), Go-поля экспортируемые (`MeetingTypeId`, `DurationMinutes`, `NextCursor`). По умолчанию `MeetingTypeId`/`Id` (нормализатор `ToCamelCase`); при желании идиоматичных `ID`/`API` можно включить `output-options.name-normalizer: ToCamelCaseWithInitialisms`, но это меняет имена Go-типов/методов (`ApiError` → `APIError`) и должно быть согласовано.
- **формат ошибки**: из `ApiError` генерируется
  ```go
  type ApiError struct {
      Code    string             `json:"code"`
      Message string             `json:"message"`
      Fields  *map[string]string `json:"fields,omitempty"`
  }
  ```
  `fields` отсутствует в JSON, если `nil`; `code`/`message` обязательны. Для strict-сервера на каждый статус генерируется свой тип ответа, например `BookingsCreateBooking409JSONResponse` (алиас `ApiError`) с методом `Visit...Response`, который сам выставляет статус и `Content-Type: application/json`. Доменные ошибки нужно возвращать этими типами, а не через `error` (иначе сработает `ResponseErrorHandlerFunc`).
- **nullable `nextCursor`**: при `nullable-type: false` (дефолт) генерируется `*string`; для `required nullable` этого достаточно. Опция `nullable-type: true` даёт `nullable.Nullable[string]` из отдельного модуля `github.com/oapi-codegen/nullable` — нужно только для различения «поле отсутствует / null / значение»; здесь `nextCursor` всегда присутствует.
- **обязательные внешние зависимости**: даже без strict generated std-http-server импортирует `github.com/oapi-codegen/runtime` и `github.com/oapi-codegen/runtime/types`; в `backend/go.mod` появится `github.com/oapi-codegen/runtime v1.8.0` и косвенные (`github.com/apapsch/go-jsonmerge/v2`, `github.com/google/uuid`). Это ломает текущее утверждение «только net/http без внешних зависимостей» из описания репозитория.

---

## 4. Стыковка `std-http-server` с `NewRouter()` и Go 1.22+

Сгенерированный v2.7.0 код (`std-http-server: true`, `strict-server: true`) содержит:

- интерфейс `StrictServerInterface` с методами вида `BookingsCreateBooking(ctx context.Context, request BookingsCreateBookingRequestObject) (BookingsCreateBookingResponseObject, error)`;
- `ServeMux` интерфейс с `HandleFunc(pattern string, handler func(http.ResponseWriter, *http.Request))` и `http.Handler` — ему удовлетворяет `*http.ServeMux`;
- `HandlerFromMux(si ServerInterface, m ServeMux) http.Handler` и `HandlerWithOptions(si, StdHTTPServerOptions{BaseRouter, BaseURL, Middlewares, ErrorHandlerFunc})`;
- регистрацию маршрутов внутри `HandlerWithOptions`:
  ```go
  m.HandleFunc(http.MethodGet+" "+options.BaseURL+"/api/bookings", wrapper.BookingsListBookings)
  m.HandleFunc(http.MethodGet+" "+options.BaseURL+"/api/meeting-types/{id}/availability", wrapper.MeetingTypesGetAvailability)
  ```
  Это ровно те же паттерны метода+пути и `{id}`, что уже используются в `backend/internal/httpapi/router.go` (`"GET /api/health"`), поэтому Go 1.22+ маршрутизация сохраняется.

`HandlerWithOptions` **мутирует переданный mux** и возвращает его же как `http.Handler`. Интеграция может выглядеть так:

```go
func NewRouter(srv api.StrictServerInterface) *http.ServeMux {
    mux := http.NewServeMux()

    strict := api.NewStrictHandlerWithOptions(srv, nil, api.StrictHTTPServerOptions{
        RequestErrorHandlerFunc:  writeJSONError(w, http.StatusBadRequest, "validation_failed", ...),
        ResponseErrorHandlerFunc: writeJSONError(w, http.StatusInternalServerError, "internal_error", ...),
    })

    api.HandlerWithOptions(strict, api.StdHTTPServerOptions{
        BaseRouter:       mux,
        ErrorHandlerFunc: func(w http.ResponseWriter, r *http.Request, err error) {
            writeJSONError(w, http.StatusBadRequest, "validation_failed", ...)
        },
    })

    return mux
}
```

- Сигнатура `NewRouter()` изменится: либо появляется параметр `StrictServerInterface` (или конкретная реализация-сервис), либо `NewRouter()` создаёт реализацию внутри. `cmd/server/main.go` и `router_test.go` (`httptest.NewServer(NewRouter())`) придётся поправить под новую сигнатуру. Возвращать можно по-прежнему `*http.ServeMux` или `http.Handler` — `http.ListenAndServe` и `httptest.NewServer` принимают оба.
- **Маршруты из контракта генерируются и заменяют ручную регистрацию**: если `GET /api/health` добавить в TypeSpec, `handleHealth` превращается в реализацию `HealthGetHealth` (strict) или `GetHealth` (non-strict), а ручной `mux.HandleFunc("GET /api/health", ...)` нужно убрать. Если оставить health вне контракта, ручной маршрут можно зарегистрировать рядом в `NewRouter()` — `http.ServeMux` это позволит. Двойная регистрация одного паттерна (и generated, и вручную) паникует при старте.
- **Дефолтные ошибки — не JSON**: `HandlerWithOptions` при ошибке привязки query/path параметров вызывает `ErrorHandlerFunc`, дефолт — `http.Error(w, err.Error(), http.StatusBadRequest)` (`text/plain`); strict-обёртка при ошибке декодирования JSON или `error` из хендлера вызывает `RequestErrorHandlerFunc`/`ResponseErrorHandlerFunc`, дефолты — `http.Error` 400/500 (`text/plain`). Чтобы сохранить контракт `{"code","message","fields"}`, их надо переопределить (пример выше). Несовпавшие маршруты и неверный метод `http.ServeMux` тоже отдают стандартный `text/plain` 404/405 — для единого JSON-конверта нужен внешний wrapper/middleware на весь mux.
- **Валидация запроса**: strict-сервер декодирует JSON через `json.Decoder` без запрета неизвестных полей и без проверки схемы; `limit` парсится runtime-биндером (`int32`), ошибка формата уйдёт в `ErrorHandlerFunc` как 400. Бизнес-валидация (сетка слотов, `slot_taken`, `validation_failed`) остаётся в хендлерах.

---

## 5. Подводные камни регенерации и проверки дрейфа в CI

1. **Рукописные правки в сгенерированных файлах теряются.** В шапке `api.gen.go` стоит `DO NOT EDIT`; `oapi-codegen` перезаписывает выходной файл, `openapi-generator` перегенерирует каталог. Кастомизацию держать в отдельных файлах (реализация интерфейса, middleware, обёртка ошибок), в `output-options.overlay` для правок спецификации или user templates. После удаления схемы `openapi-generator` может оставить старые файлы в output-директории — перед генерацией каталог SDK стоит очищать (или генерировать в чистый temp-каталог и синхронизировать).
2. **Путь `output` у oapi-codegen считается от текущего каталога, а не от конфига.** Кроме того, oapi-codegen ищет `go.mod`/`tools.mod` в текущем каталоге или до 5 уровней вверх: при запуске вне Go-модуля он выдаёт warning и не создаёт файл (воспроизведено в песочнице). Запускать из `backend/` или держать конфиг внутри модуля.
3. **Пин runtime критичен.** `go get -u` / `go mod tidy` на свежем `oapi-codegen/runtime` притянет `v1.9+` с `go 1.26.0`, что сломает Go 1.24 (аналогично ADR 0002 про `modernc.org/sqlite`). Зафиксировать `github.com/oapi-codegen/runtime v1.8.0` и не обновлять отдельно от Go.
4. **Линтеры и форматтеры на сгенерированном коде.** `golangci-lint run ./...` в `backend/` поймает `backend/internal/api`; oapi-codegen просит не линтить сгенерированный код — путь нужно исключить в `backend/.golangci.yml` (и не править `api.gen.go` вручную). `gofmt` проходит, если не включать `skip-fmt`.
5. **TS SDK конфликтует с текущими флагами `frontend/tsconfig.app.json`.** Проверено на TS 7.0.2: при `erasableSyntaxOnly: true` — ошибки `TS1294` на parameter properties (`constructor(private configuration...)`, `constructor(public response...)`) в `runtime.ts`; при `noUnusedLocals`/`noUnusedParameters` — десятки `TS6133`/`TS6192` на неиспользуемых `ToJSON`/`FromJSON`/`mapValues`/`ignoreDiscriminator`. Варианты: (а) держать SDK отдельным пакетом со своим tsconfig и собирать в `dist`/декларации (без `erasableSyntaxOnly` и `noUnused*`), (б) ослабить эти флаги во фронтенде, (в) кастомные шаблоны/постобработка. Простое исключение каталога из `include` не поможет: импортированные файлы всё равно проверяются компилятором.
6. **Prettier и oxlint.** `prettier --check` на сгенерированном SDK нашёл расхождения в 17 файлах; `oxlint --deny-warnings` на нём замечаний не дал. Нужно либо добавить каталог SDK в `frontend/.prettierignore` (и, на всякий случай, в ignore oxlint), либо прогонять `prettier --write` в задаче генерации; главное — выбрать один вариант, чтобы `format:check` в CI не спорил с генератором.
7. **`BASE_PATH = "http://localhost"` в `typescript-fetch`.** В OpenAPI без `servers` (и даже с `@server("/", ...)` — проверено) генератор пишет `BASE_PATH = "http://localhost"`. В браузере это уйдёт на порт 80 мимо Vite-прокси `/api`. Нужно создавать клиент с `new Configuration({ basePath: "" })` (или иным префиксом), чтобы запросы шли относительным `/api/...`.
8. **Java и сеть.** `openapi-generator-cli` качает JAR при первом запуске в `node_modules/@openapitools/openapi-generator-cli/versions/<version>.jar`; без Java 11+ и без доступа к сети первый запуск упадёт. JAR не коммитится, `openapitools.json` коммитится. В mise добавляем `java`, в CI `jdx/mise-action` поставит его вместе с остальными инструментами.
9. **Параллелизм задач mise.** `depends` выполняются параллельно (как в текущем `mise run check`), поэтому цепочку `tsp → openapi-generator → oapi-codegen` нельзя описывать тремя независимыми `depends`-задачами; нужен один последовательный `run`/`run = [...]` с остановкой на ошибке.
10. **Проверка дрейфа контракта и сервера в CI.** В `mise run check` (или отдельной задаче `contract:check`) запускать `mise run generate` и затем `git diff --exit-code` по `contract/openapi.yaml`, `backend/internal/api/api.gen.go`, каталогу SDK; дополнительно `git status --porcelain --untracked-files=all`, чтобы поймать новые/оставшиеся файлы от генератора. Изменение контракта без перегенерации и ручная правка `api.gen.go` будут красными. Изменение сигнатуры интерфейса дополнительно ломает компиляцию рукописной реализации (compile-time проверка).
11. **Типы и `info.version`.** OpenAPI Generator использует `info.version` как `npmVersion` по умолчанию; TypeSpec без версии даёт `0.0.0` — стоит либо задать версию осознанно, либо зафиксировать `npmVersion` в опциях (уже в примере).
12. **`mise run install` и postinstall-хук.** `contract` — отдельный npm-пакет; `mise run install` и postinstall-хук должны выполнять `npm ci` и в нём, иначе в чистом окружении/CI `npx tsp` и `npx openapi-generator-cli` не найдутся.

---

## 6. Пробелы, которые это вскрывает в контракте и спеке #2

Ничего в #2 не менялось; перечень для продуктового решения.

1. **Прямое противоречие с #2 и ADR 0003.** В #2 в разделе «Вне рамок» указаны «TypeSpec и кодогенерация», а в разделе «Фронтенд» — «Типы API пишутся руками в `src/api/`». ADR 0003 фиксирует отложенный контракт и рукописные хендлеры. Переход на цепочку из README требует пересмотра ADR 0003 и явного изменения скоупа #2 (или отдельной задачи).
2. **`GET /api/health` отсутствует в API-части #2.** Он есть в README и бэкенде (`{"status":"ok"}`), но не описан в спеке. Решить: включать его в TypeSpec-контракт (тогда `handleHealth` становится частью сгенерированного интерфейса) или явно оставить вне контракта и ручным маршрутом.
3. **Формат ошибок описан неполностью.** Не зафиксированы: тип значений `fields` (предположительно `map[string]string`) и язык/содержание сообщений; какие коды ошибок существуют кроме `validation_failed`, `meeting_type_not_found`, `slot_taken`; допустимо ли `fields` в других ошибках (текущая схема `ApiError` с опциональным `fields` это разрешает); поведение при невалидном JSON, неизвестных полях, неверном `Content-Type`, невалидных `limit`/`cursor` (какой статус и `code`), внутренних ошибках 500. В OpenAPI-схеме `fields` также не помечается как «только для `validation_failed`» без `oneOf`/отдельных моделей.
4. **`description` в ответе и запросе.** В запросе создания `description` необязателен, в примерах ответа он присутствует, а в SQLite — `NOT NULL DEFAULT ''`. Если TypeSpec-модель ответа объявить с `description?: string`, в OpenAPI/Go/TS поле станет опциональным (`*string` с `omitempty`); нужно явно решить, всегда ли сервер отдаёт `description` (пустую строку) и разделять ли модели запроса и ответа.
5. **Валидационные ограничения частично выразимы в OpenAPI.** Имя 1–80 после `trim`, описание до 500, длительность кратна 15, от 15 до 480 и не больше длины рабочего дня (зависит от `WORK_START`/`WORK_END` окружения). В схему можно добавить `@minLength`/`@maxLength`/`@minValue`/`@maxValue` (кратность 15 — через `@pattern`/`multipleOf`, если поддержано), но trim и ограничение рабочим днём остаются рантаймом; надо решить, насколько детально отражать это в контракте и что вернёт сгенерированный парсер/сервер.
6. **Пагинация `GET /api/bookings/past`.** Не определено поведение для `limit` вне диапазона (0, отрицательный, не число) и невалидного/испорченного `cursor`; правило «>100 урезается до 100» описано, но `maximum: 100` в схеме заставило бы валидировать иначе — нужно либо не ставить max в схему, либо явно описать clamp в контракте. Курсор непрозрачен, но не сказано, что вернётся при ошибке декодирования курсора.
7. **Время и часовые пояса.** `start` в запросе и ответах — `date-time` с оффсетом владельца (`+03:00`), а в БД хранится UTC фиксированной ширины. Не зафиксировано, обязателен ли оффсет в запросе, принимается ли `Z`/другой оффсет и сравнивается ли инстант по моменту времени; `format: date-time` в OpenAPI этого не гарантирует. Также нужно решить, использует ли фронтенд строки (рекомендуется `dateLibrary=string`) или `Date` (потеря оффсета).
8. **Непокрытые статусы и маршруты.** В спецификации нет ответов 500 на непредвиденные ошибки/ошибки БД, нет описания несовпавшего маршрута (404) и неверного метода (405) для `net/http`/сгенерированного mux, нет единого JSON-конверта для ошибок, возникающих до хендлера (декодирование тела, привязка query/path). Всё это придётся либо описать в контракте, либо явно принять как инфраструктурное поведение.
9. **Имена операций, теги и базовый путь.** В #2 нет `operationId` и группировки (tags): TypeSpec сгенерирует `Interface_operation`, а `typescript-fetch` — один `DefaultApi` со всеми методами; для стабильного SDK лучше заложить явные `@operationId`. Нет `servers`; `typescript-fetch` подставляет `http://localhost`, а текущий фронтенд ходит через относительный `/api` и Vite-прокси — нужно зафиксировать, что клиент создаётся с `basePath: ""`.
10. **Мелкое расхождение в #2 по фронтенду:** в спеке указан `react-router-dom`, а в `frontend/package.json` сейчас `react-router` `^8.5.4`. К Design First не относится, но при обновлении #2 стоит привести к фактической зависимости.

---

## 7. Проверенные эксперименты (песочница, вне репозитория)

- Установлены `@typespec/compiler@1.19.0`, `@typespec/http@1.19.0`, `@typespec/openapi3@1.19.0`, `@openapitools/openapi-generator-cli@2.44.1`.
- Скомпилирована модель под формы #2 (health, meeting-types, availability, bookings, past + `ApiError`, nullable `nextCursor`) под Node 22.24.0 и Go 1.24.13 из mise.
- Получено `openapi: 3.0.0`, `nextCursor` с `nullable: true` в `required`, коды ошибок как отдельные response-схемы.
- `oapi-codegen@v2.7.0` собран под Go 1.24.13 (`GOTOOLCHAIN=local`), сгенерирован Go-код (`std-http-server + strict-server`), собраны маршруты `http.MethodGet + " " + "/api/..."`; `go build ./...` с `github.com/oapi-codegen/runtime v1.8.0` прошёл под Go 1.24.13.
- `openapi-generator-cli` 7.28.0 под Node 22.24.0 и Java 18 сгенерировал `typescript-fetch` SDK; `nextCursor: string | null`, `ApiError.fields?: { [key: string]: string }`. `tsc` 7.0.2 без строгих флагов фронтенда прошёл; с флагами `frontend/tsconfig.app.json` — ошибки `TS1294` (`erasableSyntaxOnly`) и `TS6133`/`TS6192` (`noUnusedLocals`/`noUnusedParameters`). Prettier нашёл расхождения в 17 файлах, oxlint замечаний не дал.
- Зафиксировано поведение oapi-codegen без `go.mod` вверх по дереву (warning, файл не создан) и поведение `openapi-generator-cli` (`BASE_PATH = "http://localhost"` без/с `@server("/")`, JAR в `node_modules/.../versions/7.28.0.jar`).

## Источники

- Локальные: `README.md` (заявленная цепочка), `mise.toml`, `backend/go.mod`, `backend/internal/httpapi/router.go`, `backend/internal/httpapi/health.go`, `backend/internal/httpapi/router_test.go`, `frontend/package.json`, `frontend/tsconfig.app.json`, `frontend/.prettierignore`, `frontend/.oxlintrc.json`, `docs/adr/0003-handwritten-handlers-before-contract.md`, `.github/workflows/checks.yml`.
- TypeSpec: <https://github.com/microsoft/typespec/blob/main/packages/openapi3/README.md>, <https://github.com/microsoft/typespec/blob/main/website/src/content/docs/docs/emitters/openapi3/openapi.md>, <https://github.com/microsoft/typespec/blob/main/website/src/content/docs/docs/getting-started/getting-started-rest/03-handling-errors.md>.
- OpenAPI Generator: <https://github.com/OpenAPITools/openapi-generator/blob/v7.28.0/docs/generators/typescript-fetch.md>, <https://github.com/OpenAPITools/openapi-generator/releases/tag/v7.28.0>, <https://github.com/OpenAPITools/openapi-generator-cli/blob/master/apps/generator-cli/src/README.md>.
- oapi-codegen: <https://github.com/oapi-codegen/oapi-codegen/releases/tag/v2.7.0>, <https://github.com/oapi-codegen/oapi-codegen/blob/v2.7.0/README.md>, <https://github.com/oapi-codegen/oapi-codegen/blob/v2.7.0/configuration-schema.json>, <https://github.com/oapi-codegen/oapi-codegen/blob/v2.7.0/examples/minimal-server/stdhttp/api/ping.gen.go>.
- oapi-codegen/runtime: `go.mod` тегов <https://github.com/oapi-codegen/runtime/blob/v1.8.0/go.mod>, <https://github.com/oapi-codegen/runtime/blob/v1.10.0/go.mod>.
- mise: <https://mise.jdx.dev/dev-tools/backends/go.html>, <https://mise.jdx.dev/dev-tools/backends/npm.html>, <https://mise.jdx.dev/lang/java.html>, <https://mise.jdx.dev/tasks/task-configuration.html>.
