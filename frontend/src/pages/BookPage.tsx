import { Link } from 'react-router'

function BookPage() {
  return (
    <section className="card">
      <h1>Запись на встречу</h1>
      <p className="lead">Каталог типов встреч появится на следующем шаге.</p>

      <Link className="back-link" to="/">
        На главную
      </Link>
    </section>
  )
}

export default BookPage
