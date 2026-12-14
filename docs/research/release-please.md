# Исследование: release-please в монорепо

Дата: 2026-12-14. Тикет: #15 (карта #5).

## Контекст репозитория (проверено по файлам)

- `backend/` — отдельный Go-модуль: `go.mod` с `module github.com/neotmiravsego/ai-for-developers-project-386/backend`, `go 1.24`; версии в `go.mod` нет.
- `frontend/` — npm-пакет: `package.json` (`name: "frontend"`, `version: "0.0.0"`, `private: true`) и `package-lock.json` (lockfileVersion 3).
- Коммиты — Conventional Commits (`type(scope): описание`), разрешённые типы в `AGENTS.md`/README: `feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `ci`.
- `.github/workflows/checks.yml` запускает `mise run check` на `push` в любую ветку; `.github/workflows/hexlet-check.yml` — на `push` в любую ветку и на теги `**`, редактировать его нельзя.
- `mise.toml` задаёт Go 1.24.13, Node 22.24.0, golangci-lint 2.16.0; локальный pre-commit хук не хранится в репозитории.
- Репозиторий публичный (`visibility: PUBLIC`), текущая ветка по умолчанию — `main`.

## Краткий вывод

Рекомендуется **два компонента в одном manifest-конфиге** (`backend` + `frontend`) и **один общий Release PR** (поведение по умолчанию). Это даёт отдельные версии, теги и CHANGELOG для Go-модуля и npm-пакета, не требует плагинов и естественно фильтрует коммиты по путям. Минимальная настройка — два JSON-файла в корне и отдельный workflow `.github/workflows/release-please.yml`; `checks.yml` и `hexlet-check.yml` менять не нужно.

## 1. Конфигурация монорепо

### Вариант A (рекомендуемый): два компонента, один Release PR

`release-please-config.json`:

```json
{
  "$schema": "https://raw.githubusercontent.com/googleapis/release-please/main/schemas/config.json",
  "bootstrap-sha": "<полный SHA коммита перед первым вертикальным тикетом>",
  "packages": {
    "backend": {
      "release-type": "go",
      "component": "backend",
      "initial-version": "0.1.0",
      "tag-separator": "/"
    },
    "frontend": {
      "release-type": "node",
      "component": "frontend",
      "initial-version": "0.1.0",
      "changelog-path": "CHANGELOG.md"
    }
  }
}
```

`.release-please-manifest.json` (должен существовать на `main` даже пустым):

```json
{}
```

Почему так:

- `packages` — это map «путь к каталогу пакета → настройки»; manifest-релизер поддерживает монорепо и по умолчанию создаёт **один комбинированный Release PR на все пакеты** (`separate-pull-requests: false`). Если нужны отдельные PR на компонент — `"separate-pull-requests": true`.
- Коммиты распределяются по компонентам **по путям изменённых файлов** (`CommitSplit`): коммит попадает в `backend`, если затронуты файлы под `backend/`, и в `frontend`, если под `frontend/`. Scope коммита (`feat(backend): ...`) на выбор компонента не влияет — только пути. Коммит, затронувший файлы обоих каталогов, попадёт в оба компонента. Коммит без файлов (пустой, `--allow-empty`) применяется ко всем компонентам. Коммиты, затронувшие только файлы вне настроенных путей (например, корневой `README.md`), игнорируются.
- `"release-type": "go"` поддерживается штатно: стратегия `go` обновляет только `CHANGELOG.md` и (опционально, см. ниже) файл версии; `go.mod` она не трогает. `npm`-пакет получает `"release-type": "node"` — он обновляет `package.json`, `package-lock.json` и `CHANGELOG.md`. Оба типа перечислены в официальной таблице стратегий release-please.
- Компонент `backend` задан явно (`component: "backend"`), поэтому теги по умолчанию будут с префиксом компонента: `backend-…` и `frontend-…` (`include-component-in-tag` в manifest-режиме по умолчанию `true`). Для `frontend` получится `frontend-v0.1.0`.
- Для `backend` стоит задать `"tag-separator": "/"` → тег `backend/v0.1.0`. По правилам Go-модулей модуль в подкаталоге репозитория должен иметь теги с префиксом подкаталога и слэшем (`backend/v0.1.0`), иначе версия не будет видна Go-инструментам через теги. Если тег `backend-v0.1.0` устраивает (внутри репозитория Go-модуль никто не импортирует), `tag-separator` можно не задавать; для корректной модульной версии Go это дешёвая страховка.
- `initial-version: "0.1.0"` задаёт версию **первого** релиза. Без него первый релиз без записи в манифесте будет `1.0.0`. Альтернатива — заранее прописать версию в `.release-please-manifest.json` (тогда она считается уже выпущенной и следующий релиз будет бампиться от неё).
- `bootstrap-sha` ограничивает историю для первого Release PR: release-please будет собирать коммиты только после указанного SHA. Ставьте полный SHA коммита **перед** первым вертикальным тикетом, чтобы в первый релиз попал именно он, а не вся более ранняя история (`feat(frontend): add landing page` и т.п.). После мержа первого Release PR настройка игнорируется, её можно удалить.
- `changelog-path` по умолчанию и так `CHANGELOG.md` относительно каталога пакета, т.е. `backend/CHANGELOG.md` и `frontend/CHANGELOG.md`; в примере выше строка для `frontend` избыточна и приведена для наглядности.
- Плагины (`node-workspace`, `linked-versions` и т.д.) **не нужны**: в репозитории один npm-пакет без локальных npm-зависимостей на другие локальные пакеты, Go-модуль один. `node-workspace` нужен только для графа зависимостей между несколькими локальными node-пакетами. Если позже захочется синхронизировать версии `backend` и `frontend` под одну общую версию, можно добавить плагин `linked-versions`, но для старта это лишнее.

### Вариант B (альтернатива): один релиз всего репозитория

```json
{
  "packages": {
    ".": {
      "release-type": "go",
      "initial-version": "0.1.0"
    }
  }
}
```

Один CHANGELOG в корне и один тег `v0.1.0`, но:

- `frontend/package.json` автоматически обновляться не будет (его версия останется `0.0.0`), `node`-стратегия не применяется;
- все коммиты, включая корневые файлы, относятся к одному компоненту, раздельных changelog'ов по backend/frontend нет;
- чтобы обновлять `package.json`, нужен `extra-files` с json-updater (`{ "type": "json", "path": "frontend/package.json", "jsonpath": "$.version" }`) и вручную аналогично `package-lock.json`.

Поэтому для этого репозитория вариант A практичнее при почти той же минимальной конфигурации.

## 2. Conventional Commits → версии и CHANGELOG

Release-please парсит историю коммитов по Conventional Commits (спецификация `type(scope): message`, `!` или футер `BREAKING CHANGE:` для ломающих изменений). По умолчанию (versioning strategy `default`):

| Коммит | Бамп версии | В CHANGELOG по умолчанию |
| --- | --- | --- |
| `feat(...)` | minor (`0.1.0 → 0.2.0`) | Features |
| `fix(...)` | patch (`0.1.0 → 0.1.1`) | Bug Fixes |
| `perf(...)` | patch | Performance Improvements |
| `feat!`, `fix!`, `refactor!`, `BREAKING CHANGE:` в футере | major (`0.1.0 → 1.0.0`) | секция Breaking Changes |
| `revert(...)` | patch | Reverts |
| `docs`, `chore`, `refactor`, `test`, `build`, `ci` | не бампит (это не «releasable units») | скрыты по умолчанию |

Тонкости:

- В репозитории разрешены типы `feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `ci` — они полностью совместимы с release-please. Коммиты только с `docs/chore/test/ci/refactor` не создадут Release PR и не изменят версию; `refactor!` с `!` или `BREAKING CHANGE` даст major-бамп. `perf` в списке разрешённых сейчас отсутствует, но release-please считает его бампом patch.
- `Release-As: x.y.z` в теле коммита принудительно задаёт версию следующего релиза (release-please ищет этот футер в коммитах).
- `bump-minor-pre-major: true` — чтобы ломающие изменения до 1.0.0 бампили minor, а не major; `bump-patch-for-minor-pre-major: true` — чтобы `feat` до 1.0.0 бампил patch. Оба по умолчанию `false`; добавлять только при осознанном решении о версионировании 0.x.
- Скрытые по умолчанию типы (`docs/chore/refactor/test/ci`) можно показать/переименовать через `changelog-sections` в конфиге.
- Рекомендуется **squash-merge** PR: тогда в `main` попадает один коммит, и его сообщение (заголовок PR) должно быть в Conventional Commits. При merge-коммитах в историю попадают merge-коммиты вида `Merge pull request #...`; они не являются Conventional Commits и не дают релизных изменений, а changelog хуже контролируется.
- Проверить конфиг и будущий PR без реальных действий можно CLI: `npx release-please@latest manifest-pr --dry-run --debug` (или `release-please release-pr --dry-run`) с GitHub-токеном.

## 3. Что обновляется автоматически

| Артефакт | `release-type: go` (`backend/`) | `release-type: node` (`frontend/`) |
| --- | --- | --- |
| CHANGELOG | `backend/CHANGELOG.md` (создаётся при отсутствии) | `frontend/CHANGELOG.md` |
| Версия пакета | `go.mod` **не обновляется** (в Go-модулях версия определяется git-тегом) | `frontend/package.json` (`version`) и `frontend/package-lock.json` (`version` и `packages[""].version`) |
| Манифест | `.release-please-manifest.json` в корне (новые версии компонентов) | то же |
| PR | один общий Release PR с изменениями всех затронутых компонентов (метка `autorelease: pending`, при необходимости — метки `autorelease: pending`/`tagged`) | то же |
| После мержа Release PR | git-тег и GitHub Release на каждый компонент (`backend/v0.1.0` с `tag-separator: "/"`; `frontend-v0.1.0`), метка PR меняется на `autorelease: tagged` | то же |

Про Go-файл версии: стратегия `go` умеет дополнительно обновлять файл с константой вида `const Version = "x.y.z"`, если указать `"version-file": "internal/version.go"` (или другой путь) в настройках пакета. Сейчас такого файла в `backend/` нет, поэтому ничего добавлять не нужно; `go.mod` менять не требуется и release-please его не трогает. Специальных плагинов для Go нет — штатной стратегии `go` достаточно.

Публикацией в npm/registry release-please не занимается: `frontend` имеет `private: true`, поэтому публиковать пакет не нужно; bump версии в `package.json`/lock-файле при этом работает. Go-модуль «публикуется» через git-теги; для модуля в подкаталоге нужен префикс `backend/` (см. выше).

## 4. GitHub Actions: workflow, права, токен

Отдельный файл `.github/workflows/release-please.yml` (не трогая существующие workflow):

```yaml
name: release-please

on:
  push:
    branches:
      - main

permissions:
  contents: write
  issues: write
  pull-requests: write

jobs:
  release-please:
    runs-on: ubuntu-latest
    steps:
      - uses: googleapis/release-please-action@v5
        with:
          token: ${{ secrets.GITHUB_TOKEN }}
```

- Manifest-режим в action v4/v5 — режим по умолчанию: `release-type` не указывается, action сам читает `release-please-config.json` и `.release-please-manifest.json` (пути можно переопределить `config-file`/`manifest-file`). Актуальный мажор action на 2026-12-14 — `v5` (последний релиз `v5.0.3`), release-please CLI/библиотека — `v17.12.0`.
- `permissions` обязательны: `contents: write` (коммиты в Release PR, теги, GitHub Release), `pull-requests: write` (создание/обновление PR), `issues: write` (метки/связи с PR). Официальный README action требует именно эти три разрешения.
- `token` можно не указывать — по умолчанию action берёт `${{ github.token }}` (тот же `GITHUB_TOKEN`). Явная передача `secrets.GITHUB_TOKEN` эквивалентна.
- В настройках репозитория должно быть включено **Settings → Actions → General → Workflow permissions → «Allow GitHub Actions to create and approve pull requests»**, иначе `GITHUB_TOKEN` не сможет создавать Release PR. Это настройка репозитория, а не файла workflow.
- Использовать `release-please-action@v5` (или зафиксировать SHA) в отдельном workflow; `.github/workflows/checks.yml` и `.github/workflows/hexlet-check.yml` менять не требуется.

### Совместимость с `checks.yml` и `hexlet-check.yml`

- `checks.yml` и `hexlet-check.yml` слушают событие `push` (в любые ветки; hexlet-check ещё и теги). Коммиты и теги, созданные с `GITHUB_TOKEN`, **не порождают новые запуски `push`-workflow** — это документированное поведение GitHub. Следствия:
  - push release-please в ветку своего Release PR не запускает `checks.yml` и `hexlet-check.yml` на этой ветке;
  - создание тега при выпуске через `GITHUB_TOKEN` не запускает `hexlet-check.yml` на теге;
  - сам мерж Release PR в `main` делает человек через UI, это обычный push в `main` — после мержа `checks.yml` и `hexlet-check.yml` отработают на `main`.
  - Для события `pull_request` GitHub теперь создаёт запуски от `GITHUB_TOKEN` в состоянии «approval-required», но `checks.yml` всё равно не слушает `pull_request`, поэтому на Release PR проверки автоматически не появятся.
- Если нужно, чтобы CI (`checks.yml`) гонялся на PR release-please до мержа и/или запускался hexlet-check на тегах, нужен токен не от `GITHUB_TOKEN`: Personal Access Token (fine-grained с правами Contents/PR/Issues write) или GitHub App installation token, положенный в секрет (`secrets.RELEASE_PLEASE_TOKEN`). PAT/App-токен генерирует события, которые запускают workflow. Минусы: срок жизни/ротация PAT, более широкие права; для минимальной настройки это не требуется.
- Если на `main` включена защита с обязательными status checks, PR от бота без прогона `checks.yml` может не пройти; в таком случае либо PAT/App-токен, либо послабление правил для release-please.
- Форматирование обновляемых файлов не конфликтует с проверками: `backend/CHANGELOG.md` и `frontend/package.json`/`package-lock.json` обновляются с сохранением отступов и перевода строки; Prettier в `frontend` проверяет `package.json`, но формат `JSON.stringify` с 2 пробелами и двойными кавычками совместим с `frontend/.prettierrc.json` (`semi: false`, `singleQuote: true` к JSON не применяются), а `package-lock.json` в `frontend/.prettierignore`.
- Локальный pre-commit хук mise на коммиты бота не распространяется (он не в репозитории и в CI не ставится) — это не мешает. `hexlet-check.yml` не редактируется.

## 5. Минимальная последовательность «после первой функции»

1. Первый вертикальный тикет (список типов встреч) смержен в `main` обычным Conventional Commit (`feat(...)`).
2. Создать ветку (например, `chore/release-please`) и добавить:
   - `release-please-config.json` (два пакета `backend` и `frontend`, `initial-version: "0.1.0"`, `bootstrap-sha` = SHA коммита перед первым вертикальным тикетом, для `backend` — `tag-separator: "/"`);
   - `.release-please-manifest.json` с `{}`;
   - `.github/workflows/release-please.yml` с `on: push: branches: [main]`, правами `contents: write`, `issues: write`, `pull-requests: write` и шагом `googleapis/release-please-action@v5`.
   - При необходимости включить в настройках репозитория «Allow GitHub Actions to create and approve pull requests».
3. Смержить PR настройки в `main` (Conventional Commit, например `chore: add release-please config`).
4. Action на push в `main` откроет Release PR с версией `0.1.0` для затронутых компонентов (если `backend`/`frontend` были затронуты коммитами после `bootstrap-sha`). Проверить diff (CHANGELOG, `frontend/package.json`, `frontend/package-lock.json`, `.release-please-manifest.json`).
5. Смержить Release PR → action создаст теги и GitHub Releases; `.release-please-manifest.json` уже содержит `0.1.0`. Настройку `bootstrap-sha` после этого можно удалить.

Дальше цикл повторяется автоматически: новые `feat`/`fix` в `main` → обновление Release PR → мерж → новый тег/релиз.

## 6. Подводные камни

- **Scope ≠ компонент.** Выбор пакета идёт по путям затронутых файлов; `feat(backend)` с изменениями только в `frontend/` попадёт в `frontend`. Следите за тем, куда реально пишутся файлы.
- **Только «релизные» типы создают релиз.** Коммиты `docs`, `chore`, `test`, `ci`, `refactor` (без `!`) не откроют/не обновят Release PR. Для изменений, меняющих версию, нужен `feat`/`fix` (или breaking).
- **Названия PR при squash-merge.** Заголовок PR становится сообщением коммита — он должен быть в Conventional Commits (иначе merge-коммит/заголовок вида `Add feature` не будет распознан).
- **История при первом запуске.** Без `bootstrap-sha` первый Release PR соберёт все подходящие коммиты из истории; задайте SHA до первого вертикального тикета. `bootstrap-sha` должен быть полным SHA.
- **Манифест обязателен.** `.release-please-manifest.json` должен существовать на `main` даже пустым; иначе manifest-режим не стартует.
- **Первая версия.** По умолчанию первый релиз — `1.0.0`; для `0.1.0` нужен `initial-version: "0.1.0"` (или запись в манифесте до первого запуска, но тогда это будет уже «предыдущая» версия для бампа).
- **Go-теги.** Для модуля в подкаталоге Go ждёт тег `backend/vX.Y.Z`; дефолтный `backend-vX.Y.Z` Go-модулем не распознаётся. `tag-separator: "/"` решает это без плагинов.
- **`GITHUB_TOKEN` и CI.** Без PAT/App-токена `checks.yml` не запустится на ветке Release PR и `hexlet-check.yml` — на теге. Для учебного репозитория это приемлемо (после мержа в `main` проверки запустятся), но при защите ветки обязательными проверками PR бота может оказаться заблокирован.
- **Настройка репозитория.** «Allow GitHub Actions to create and approve pull requests» может быть выключена по умолчанию — без неё action упадёт на создании PR.
- **`frontend` private.** `private: true` не мешает bump'у версии; релиз-please ничего не публикует, поэтому npm-токен не нужен. Не добавляйте публикацию в workflow.
- **Теги и `include-component-in-tag`.** В manifest-режиме префикс компонента в теге включён по умолчанию; два компонента не конфликтуют (`backend/...` и `frontend-...`). Если отключить `include-component-in-tag`, оба компонента будут претендовать на теги `vX.Y.Z` — не делайте так в монорепо.
- **Несколько компонентов в одном PR.** По умолчанию изменения обоих пакетов идут в одном Release PR; если нужны отдельные PR — `separate-pull-requests: true`. Не путать с `linked-versions` (синхронизация номеров версий) — это отдельный плагин.
- **Права workflow.** `permissions` должны быть заданы в самом `release-please.yml`; глобальные настройки по умолчанию могут быть read-only. Не расширяйте права `checks.yml`/`hexlet-check.yml` — они не участвуют в release-please.

## Источники

- release-please README (стратегии, Conventional Commits, Release PR, поведение без релизных коммитов): https://github.com/googleapis/release-please/blob/main/README.md
- Manifest-driven release-please (монорепо, `packages`, манифест, `bootstrap-sha`, `initial-version`, плагины, теги, `Release-As`): https://github.com/googleapis/release-please/blob/main/docs/manifest-releaser.md
- Кастомизация (extra-files, changelog, versioning strategies): https://github.com/googleapis/release-please/blob/main/docs/customizing.md
- CLI и bootstrap (`initial-version`): https://github.com/googleapis/release-please/blob/main/docs/cli.md
- Схема конфига (значения по умолчанию, `include-component-in-tag`, `tag-separator`, `initial-version`, `version-file`): https://github.com/googleapis/release-please/blob/main/schemas/config.json
- Исходники стратегий и апдейтеров: `src/strategies/go.ts`, `src/strategies/node.ts`, `src/strategies/base.ts`, `src/manifest.ts`, `src/util/commit-split.ts`, `src/updaters/go/version-go.ts`, `src/updaters/node/package-json.ts`, `src/updaters/node/package-lock-json.ts`, `src/util/tag-name.ts` — https://github.com/googleapis/release-please/tree/main/src
- Типы коммитов и секции changelog по умолчанию: https://github.com/conventional-changelog/conventional-changelog/blob/master/packages/conventional-changelog-conventionalcommits/src/constants.js
- release-please-action README (permissions, GITHUB_TOKEN vs PAT, manifest-режим, настройки репозитория): https://github.com/googleapis/release-please-action/blob/main/README.md
- release-please-action `action.yml` и релизы: https://github.com/googleapis/release-please-action/blob/main/action.yml , https://github.com/googleapis/release-please-action/releases
- GitHub Docs: события, порождённые `GITHUB_TOKEN`, и исключения: https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow
- GitHub Docs: настройка Actions в репозитории, «Allow GitHub Actions to create and approve pull requests»: https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository
- Go Modules Reference: теги для модуля в подкаталоге (`<subdir>/vX.Y.Z`): https://go.dev/ref/mod
