import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import {
  ApiClientError,
  getAvailability,
  getMeetingTypeCatalog,
} from '../api/client'
import type { AvailabilityDay, MeetingType, Slot } from '../api/generated'

type LoadState = {
  key: string
  status: 'loading' | 'error' | 'ready' | 'not-found'
  meetingType: MeetingType | null
  days: AvailabilityDay[]
  message: string
}

const initialState: LoadState = {
  key: '',
  status: 'loading',
  meetingType: null,
  days: [],
  message: '',
}

function formatCalendarDate(date: string): string {
  const parts = date.split('-')
  if (parts.length !== 3) {
    return date
  }
  const [year, month, day] = parts
  return `${day}.${month}.${year}`
}

function slotEndpoint(value: string): { time: string; offset: string } {
  return { time: value.slice(11, 16), offset: value.slice(19) }
}

function formatSlot(slot: Slot): string {
  const start = slotEndpoint(slot.start)
  const end = slotEndpoint(slot.end)
  if (start.offset === end.offset) {
    return `${start.time}–${end.time} UTC${start.offset}`
  }
  return `${start.time} UTC${start.offset} – ${end.time} UTC${end.offset}`
}

function AvailabilityPage() {
  const { typeId } = useParams()
  const [attempt, setAttempt] = useState(0)
  const requestKey = `${typeId ?? ''}:${attempt}`
  const [loadedState, setState] = useState<LoadState>(initialState)
  const [selectedDate, setSelectedDate] = useState('')

  useEffect(() => {
    if (!typeId) {
      return
    }
    let active = true
    const key = `${typeId}:${attempt}`

    Promise.all([getMeetingTypeCatalog(), getAvailability(typeId)])
      .then(([catalog, availability]) => {
        if (!active) {
          return
        }
        const meetingType = catalog.items.find((item) => item.id === typeId)
        if (!meetingType) {
          setState({
            key,
            status: 'not-found',
            meetingType: null,
            days: [],
            message: '',
          })
          return
        }
        const firstAvailableDay = availability.days.find(
          (day) => day.slots.length > 0,
        )
        setState({
          key,
          status: 'ready',
          meetingType,
          days: availability.days,
          message: '',
        })
        setSelectedDate(firstAvailableDay?.date ?? '')
      })
      .catch((error: unknown) => {
        if (!active) {
          return
        }
        if (
          error instanceof ApiClientError &&
          error.status === 404 &&
          error.apiError?.code === 'meeting_type_not_found'
        ) {
          setState({
            key,
            status: 'not-found',
            meetingType: null,
            days: [],
            message: '',
          })
          return
        }
        const message =
          error instanceof ApiClientError
            ? error.message
            : 'Не удалось загрузить доступность'
        setState({
          key,
          status: 'error',
          meetingType: null,
          days: [],
          message,
        })
      })

    return () => {
      active = false
    }
  }, [typeId, attempt])

  const state: LoadState = !typeId
    ? {
        key: requestKey,
        status: 'not-found',
        meetingType: null,
        days: [],
        message: '',
      }
    : loadedState.key === requestKey
      ? loadedState
      : { ...initialState, key: requestKey }

  const selectedDay = state.days.find((day) => day.date === selectedDate)
  const hasAnySlots = state.days.some((day) => day.slots.length > 0)

  return (
    <section className="card">
      {state.status === 'loading' && (
        <>
          <h1>Доступность времени</h1>
          <p role="status">Загружаем доступное время…</p>
        </>
      )}

      {state.status === 'error' && (
        <>
          <h1>Доступность времени</h1>
          <div className="catalog-state" role="alert">
            <p>Не удалось загрузить доступное время.</p>
            <p>{state.message}</p>
            <button
              className="button"
              type="button"
              onClick={() => {
                setAttempt((value) => value + 1)
              }}
            >
              Повторить
            </button>
          </div>
        </>
      )}

      {state.status === 'not-found' && (
        <div className="catalog-state">
          <h1>Такого типа встреч нет</h1>
          <p>Проверьте ссылку или выберите тип встречи в каталоге.</p>
          <Link className="button" to="/book">
            В каталог
          </Link>
        </div>
      )}

      {state.status === 'ready' && state.meetingType && (
        <>
          <h1>{state.meetingType.name}</h1>
          {state.meetingType.description && (
            <p className="lead">{state.meetingType.description}</p>
          )}
          <p className="meeting-duration">
            {state.meetingType.durationMinutes} минут
          </p>
          <p className="lead">Время показано в часовом поясе владельца.</p>

          {!hasAnySlots && (
            <div className="catalog-state" role="status">
              <h2>Свободного времени нет</h2>
              <p>В ближайшие 14 дней нет свободного времени.</p>
            </div>
          )}

          <h2>Дни</h2>
          <ol className="day-list">
            {state.days.map((day) => (
              <li key={day.date}>
                <button
                  type="button"
                  className={
                    day.date === selectedDate
                      ? 'day-button day-button--selected'
                      : 'day-button'
                  }
                  data-date={day.date}
                  disabled={day.slots.length === 0}
                  aria-pressed={day.date === selectedDate}
                  onClick={() => setSelectedDate(day.date)}
                >
                  {formatCalendarDate(day.date)}
                </button>
              </li>
            ))}
          </ol>

          {hasAnySlots && selectedDay && (
            <>
              <h2>Свободное время на {formatCalendarDate(selectedDay.date)}</h2>
              <ol className="slot-list">
                {selectedDay.slots.map((slot) => (
                  <li key={slot.start}>
                    <button
                      type="button"
                      className="slot-button"
                      data-slot-start={slot.start}
                    >
                      {formatSlot(slot)}
                    </button>
                  </li>
                ))}
              </ol>
            </>
          )}

          <Link className="back-link" to="/book">
            Ко всем типам встреч
          </Link>
        </>
      )}
    </section>
  )
}

export default AvailabilityPage
