import { Link } from 'react-router'

function OwnerPage() {
  return (
    <section className="card">
      <h1>Панель владельца</h1>
      <p className="lead">
        Создание типов встреч и список записей появятся на следующем шаге.
      </p>

      <Link className="back-link" to="/">
        На главную
      </Link>
    </section>
  )
}

export default OwnerPage
