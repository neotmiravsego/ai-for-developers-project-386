import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ApiClientError, getMeetingTypeCatalog } from '../api/client'
import type { MeetingType } from '../api/generated'

type CatalogState = {
  status: 'loading' | 'error' | 'ready'
  items: MeetingType[]
  message: string
}

const initialState: CatalogState = {
  status: 'loading',
  items: [],
  message: '',
}

function BookPage() {
  const [attempt, setAttempt] = useState(0)
  const [catalog, setCatalog] = useState<CatalogState>(initialState)

  useEffect(() => {
    let active = true

    getMeetingTypeCatalog()
      .then((result) => {
        if (active) {
          setCatalog({ status: 'ready', items: result.items, message: '' })
        }
      })
      .catch((error: unknown) => {
        if (active) {
          const message =
            error instanceof ApiClientError
              ? error.message
              : 'Не удалось загрузить типы встреч'
          setCatalog({ status: 'error', items: [], message })
        }
      })

    return () => {
      active = false
    }
  }, [attempt])

  return (
    <section className="card">
      <h1>Запись на встречу</h1>
      <p className="lead">Выберите подходящий тип встречи.</p>

      {catalog.status === 'loading' && (
        <p role="status">Загружаем типы встреч…</p>
      )}

      {catalog.status === 'error' && (
        <div className="catalog-state" role="alert">
          <p>Не удалось загрузить типы встреч.</p>
          <p>{catalog.message}</p>
          <button
            className="button"
            type="button"
            onClick={() => {
              setCatalog(initialState)
              setAttempt((value) => value + 1)
            }}
          >
            Повторить
          </button>
        </div>
      )}

      {catalog.status === 'ready' && catalog.items.length === 0 && (
        <div className="catalog-state">
          <h2>Пока нет типов встреч</h2>
          <p>Владелец ещё не опубликовал варианты встреч.</p>
        </div>
      )}

      {catalog.status === 'ready' && catalog.items.length > 0 && (
        <ul className="meeting-list">
          {catalog.items.map((item) => (
            <li key={item.id}>
              <Link
                className="meeting-card meeting-card--link"
                to={`/book/${item.id}`}
              >
                <h2>{item.name}</h2>
                {item.description && <p>{item.description}</p>}
                <p className="meeting-duration">{item.durationMinutes} минут</p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Link className="back-link" to="/">
        На главную
      </Link>
    </section>
  )
}

export default BookPage
