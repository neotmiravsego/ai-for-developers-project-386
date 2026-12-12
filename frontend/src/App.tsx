import { useEffect, useState } from 'react'
import './App.css'

type HealthStatus = 'loading' | 'ok' | 'error'

type HealthResponse = {
  status: string
}

function App() {
  const [status, setStatus] = useState<HealthStatus>('loading')
  const [details, setDetails] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function checkHealth() {
      try {
        const response = await fetch('/api/health', {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        })

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`)
        }

        const data = (await response.json()) as HealthResponse
        setStatus('ok')
        setDetails(JSON.stringify(data))
      } catch (error) {
        if (controller.signal.aborted) {
          return
        }
        setStatus('error')
        setDetails(
          error instanceof Error ? error.message : 'неизвестная ошибка',
        )
      }
    }

    void checkHealth()

    return () => controller.abort()
  }, [])

  return (
    <main className="page">
      <section className="card">
        <h1>Календарь звонков</h1>
        <p className="lead">
          Сервис бронирования встреч: владелец создаёт типы встреч, гость
          выбирает свободное время.
        </p>

        <div className={`status status--${status}`}>
          <span className="status__dot" aria-hidden="true" />
          <div>
            <p className="status__title">
              {status === 'loading' && 'Проверяем подключение к серверу…'}
              {status === 'ok' && 'Сервер доступен'}
              {status === 'error' && 'Сервер недоступен'}
            </p>
            <p className="status__details">
              GET /api/health{details !== '' && ` → ${details}`}
            </p>
          </div>
        </div>

        {status === 'error' && (
          <p className="hint">
            Убедитесь, что бэкенд запущен:{' '}
            <code>cd backend && go run ./cmd/server</code>
          </p>
        )}
      </section>
    </main>
  )
}

export default App
