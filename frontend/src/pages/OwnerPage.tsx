import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router'
import {
  ApiClientError,
  createMeetingType,
  getMeetingTypeCatalog,
} from '../api/client'
import type { MeetingType } from '../api/generated'
import { PastBookingsSection } from './PastBookingsSection'
import { UpcomingBookingsSection } from './UpcomingBookingsSection'

type FieldName = 'id' | 'name' | 'description' | 'durationMinutes'

type FieldErrors = Partial<Record<FieldName, string>>

type FormValues = {
  id: string
  name: string
  description: string
  durationMinutes: string
}

type FormStatus = 'idle' | 'submitting' | 'success' | 'error'

type CatalogState = {
  status: 'loading' | 'error' | 'ready'
  items: MeetingType[]
  message: string
}

const emptyForm: FormValues = {
  id: '',
  name: '',
  description: '',
  durationMinutes: '30',
}

const initialCatalog: CatalogState = {
  status: 'loading',
  items: [],
  message: '',
}

const fieldNames: FieldName[] = ['id', 'name', 'description', 'durationMinutes']

function isFieldName(value: string): value is FieldName {
  return (fieldNames as string[]).includes(value)
}

function OwnerPage() {
  const [form, setForm] = useState<FormValues>(emptyForm)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formStatus, setFormStatus] = useState<FormStatus>('idle')
  const [formMessage, setFormMessage] = useState('')
  const [catalog, setCatalog] = useState<CatalogState>(initialCatalog)
  const [catalogAttempt, setCatalogAttempt] = useState(0)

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
  }, [catalogAttempt])

  function reloadCatalog() {
    setCatalog(initialCatalog)
    setCatalogAttempt((value) => value + 1)
  }

  function updateField(name: FieldName, value: string) {
    setForm((current) => ({ ...current, [name]: value }))
    setFieldErrors((current) => ({ ...current, [name]: undefined }))
    setFormStatus('idle')
    setFormMessage('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (formStatus === 'submitting') {
      return
    }
    setFormStatus('submitting')
    setFieldErrors({})
    setFormMessage('')

    try {
      await createMeetingType({
        id: form.id,
        name: form.name,
        description: form.description.trim() === '' ? null : form.description,
        durationMinutes: Number(form.durationMinutes),
      })
      setForm(emptyForm)
      setFormStatus('success')
      setFormMessage('Тип встречи создан')
      reloadCatalog()
    } catch (error) {
      setFormStatus('error')
      if (error instanceof ApiClientError) {
        const fields = error.apiError?.fields
        if (error.status === 422 && fields) {
          const mapped: FieldErrors = {}
          for (const [key, message] of Object.entries(fields)) {
            if (isFieldName(key)) {
              mapped[key] = message
            }
          }
          setFieldErrors(mapped)
          setFormMessage('Проверьте выделенные поля.')
        } else if (error.status === 409) {
          setFieldErrors({ id: 'Используйте другой идентификатор.' })
          setFormMessage('Тип встречи с таким идентификатором уже существует.')
        } else {
          setFormMessage(error.message)
        }
      } else {
        setFormMessage('Не удалось создать тип встречи')
      }
    }
  }

  const submitting = formStatus === 'submitting'

  return (
    <section className="card">
      <h1>Панель владельца</h1>
      <p className="lead">
        Создайте тип встречи: гости увидят его в каталоге и смогут выбрать
        подходящее время.
      </p>

      <section className="owner-section" aria-labelledby="create-heading">
        <h2 id="create-heading">Новый тип встречи</h2>

        {formStatus === 'success' && formMessage && (
          <p className="form-message form-message--success" role="status">
            {formMessage}
          </p>
        )}
        {formStatus === 'error' && formMessage && (
          <p className="form-message form-message--error" role="alert">
            {formMessage}
          </p>
        )}

        <form className="owner-form" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="meeting-type-id">Идентификатор</label>
            <input
              id="meeting-type-id"
              name="id"
              type="text"
              value={form.id}
              onChange={(event) => updateField('id', event.target.value)}
              required
              maxLength={64}
              pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
              autoComplete="off"
              aria-invalid={fieldErrors.id ? true : undefined}
              aria-describedby={
                fieldErrors.id ? 'meeting-type-id-error' : undefined
              }
              disabled={submitting}
            />
            <p className="field-hint">
              Строчные латинские буквы, цифры и одиночные дефисы, до 64
              символов.
            </p>
            {fieldErrors.id && (
              <p className="field-error" id="meeting-type-id-error">
                {fieldErrors.id}
              </p>
            )}
          </div>

          <div className="field">
            <label htmlFor="meeting-type-name">Название</label>
            <input
              id="meeting-type-name"
              name="name"
              type="text"
              value={form.name}
              onChange={(event) => updateField('name', event.target.value)}
              required
              maxLength={80}
              aria-invalid={fieldErrors.name ? true : undefined}
              aria-describedby={
                fieldErrors.name ? 'meeting-type-name-error' : undefined
              }
              disabled={submitting}
            />
            {fieldErrors.name && (
              <p className="field-error" id="meeting-type-name-error">
                {fieldErrors.name}
              </p>
            )}
          </div>

          <div className="field">
            <label htmlFor="meeting-type-description">Описание</label>
            <textarea
              id="meeting-type-description"
              name="description"
              value={form.description}
              onChange={(event) =>
                updateField('description', event.target.value)
              }
              maxLength={500}
              aria-invalid={fieldErrors.description ? true : undefined}
              aria-describedby={
                fieldErrors.description
                  ? 'meeting-type-description-error'
                  : undefined
              }
              disabled={submitting}
            />
            {fieldErrors.description && (
              <p className="field-error" id="meeting-type-description-error">
                {fieldErrors.description}
              </p>
            )}
          </div>

          <div className="field">
            <label htmlFor="meeting-type-duration">Длительность, минут</label>
            <input
              id="meeting-type-duration"
              name="durationMinutes"
              type="number"
              value={form.durationMinutes}
              onChange={(event) =>
                updateField('durationMinutes', event.target.value)
              }
              required
              min={15}
              max={480}
              step={15}
              aria-invalid={fieldErrors.durationMinutes ? true : undefined}
              aria-describedby={
                fieldErrors.durationMinutes
                  ? 'meeting-type-duration-error'
                  : undefined
              }
              disabled={submitting}
            />
            {fieldErrors.durationMinutes && (
              <p className="field-error" id="meeting-type-duration-error">
                {fieldErrors.durationMinutes}
              </p>
            )}
          </div>

          <button className="button" type="submit" disabled={submitting}>
            {submitting ? 'Создаём…' : 'Создать тип встречи'}
          </button>
        </form>
      </section>

      <section className="owner-section" aria-labelledby="catalog-heading">
        <h2 id="catalog-heading">Типы встреч</h2>

        {catalog.status === 'loading' && (
          <p role="status">Загружаем типы встреч…</p>
        )}

        {catalog.status === 'error' && (
          <div className="catalog-state" role="alert">
            <p>Не удалось загрузить типы встреч.</p>
            <p>{catalog.message}</p>
            <button className="button" type="button" onClick={reloadCatalog}>
              Повторить
            </button>
          </div>
        )}

        {catalog.status === 'ready' && catalog.items.length === 0 && (
          <p>Типов встреч пока нет.</p>
        )}

        {catalog.status === 'ready' && catalog.items.length > 0 && (
          <ul className="meeting-list">
            {catalog.items.map((item) => (
              <li className="meeting-card" key={item.id}>
                <h3>{item.name}</h3>
                {item.description && <p>{item.description}</p>}
                <p className="meeting-duration">{item.durationMinutes} минут</p>
                <p className="meeting-id">id: {item.id}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <UpcomingBookingsSection />
      <PastBookingsSection />

      <Link className="back-link" to="/">
        На главную
      </Link>
    </section>
  )
}

export default OwnerPage
