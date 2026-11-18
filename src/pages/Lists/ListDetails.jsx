import { useEffect, useLayoutEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../../api';
import './Lists.css';
import './ListDetails.css';

function ListMovies({ movies }) {
  if (movies.length === 0) {
    return <p>Listalla ei ole elokuvia.</p>;
  }

  return (
    <ul className="lists-grid">
      {movies.map((movie) => {
        let poster;
        if (movie.poster_path) {
          poster = (
            <img
              className="list-detail-poster"
              src={`https://image.tmdb.org/t/p/w185${movie.poster_path}`}
              alt=""
              loading="lazy"
            />
          );
        } else {
          poster = <div className="list-detail-poster list-detail-poster-fallback">Ei julistetta</div>;
        }

        return (
          <li key={movie.movie_id} className="lists-card">
            <Link to={`/movieownpage/${movie.movie_id}`} className="lists-card-link" aria-label={movie.title}>
              {poster}
              <p className="lists-card-title">{movie.title}</p>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default function ListDetails() {
  const { id } = useParams();
  const [result, setResult] = useState(null);

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  useEffect(() => {
    const controller = new AbortController();
    api(`/lists/${encodeURIComponent(id)}`, { signal: controller.signal })
      .then(({ list }) => {
        if (!controller.signal.aborted) {
          setResult({ id, list });
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setResult({ id, error: error.message });
        }
      });
    return () => controller.abort();
  }, [id]);

  let content;
  if (!result || result.id !== id) {
    content = <p role="status">Ladataan listaa...</p>;
  } else if (result.error) {
    content = <p role="alert">{result.error}</p>;
  } else {
    const { list } = result;
    let visibility;
    if (list.is_private) {
      visibility = 'Yksityinen';
    } else {
      visibility = 'Julkinen';
    }

    content = (
      <>
        <header className="list-detail-header">
          <h1>{list.title}</h1>
          <p className="list-detail-meta">{list.nickname} · {visibility}</p>
          {list.description && <p className="list-detail-description">{list.description}</p>}
        </header>
        <section aria-labelledby="list-detail-movies-title">
          <h2 id="list-detail-movies-title">Elokuvat ({list.movies.length})</h2>
          <ListMovies movies={list.movies} />
        </section>
      </>
    );
  }

  return (
    <article className="lists-page list-detail-page" lang="fi">
      <Link to="/lists" className="list-detail-back-link">← Takaisin listoihin</Link>
      {content}
    </article>
  );
}
