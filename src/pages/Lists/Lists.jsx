import { useEffect, useLayoutEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../../api';
import "./Lists.css";
import './ListDetails.css';

function ListCard({ list, isOwn = false, heading = 'h2' }) {
  const Heading = heading;
  const posters = list.preview_movies.slice(0, 3);
  const posterClasses = ['lists-poster-front', 'lists-poster-middle', 'lists-poster-back'];

  let listOwner;
  if (isOwn) {
    if (list.is_private) {
      listOwner = 'Yksityinen';
    } else {
      listOwner = 'Julkinen';
    }
  } else {
    listOwner = list.nickname;
  }

  let movieCountLabel;
  if (list.movie_count === 1) {
    movieCountLabel = 'elokuva';
  } else {
    movieCountLabel = 'elokuvaa';
  }

  let posterContent;
  if (posters.length === 0) {
    posterContent = <span className="lists-no-movies">Ei elokuvia</span>;
  } else {
    posterContent = posters.map((movie, index) => {
      if (movie.poster_path) {
        return (
          <img
            key={movie.movie_id}
            className={`lists-poster ${posterClasses[index]}`}
            src={`https://image.tmdb.org/t/p/w185${movie.poster_path}`}
            alt={`${movie.title} - juliste`}
            loading="lazy"
          />
        );
      }

      return (
        <span key={movie.movie_id} className={`lists-poster lists-poster-fallback ${posterClasses[index]}`}>
          {movie.title}
        </span>
      );
    });
  }

  return (
    <li className="lists-card">
      <Link to={`/lists/${list.list_id}`} className="lists-card-link" aria-label={list.title}>
        <div className="lists-poster-stack" data-count={posters.length}>
          {posterContent}
        </div>
        <Heading className="lists-card-title">{list.title}</Heading>
        <div className="lists-card-details">
          <span className="lists-card-user">
            {listOwner}
          </span>
          <span className="lists-card-count">
            {list.movie_count} {movieCountLabel}
          </span>
        </div>
      </Link>
    </li>
  )
}

function useLists(path = '/lists') {
  const [result, setResult] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    api(path, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setResult({ path, data });
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setResult({ path, error: error.message });
        }
      });
    return () => controller.abort();
  }, [path]);

  return result?.path === path ? result : null;
}

export default function Lists() {
  const result = useLists();
  const { ownLists = [], communityLists = [] } = result?.data ?? {};
  const loading = result === null;
  const error = result?.error;

  let ownListsTitle;
  if (!loading && !error && ownLists.length === 0) {
    ownListsTitle = 'Sinulla ei ole omia listoja';
  } else {
    ownListsTitle = 'Omat listat';
  }

  return (
    <div className="lists-page" lang="fi">
      <section className="lists-own" aria-labelledby="lists-own-title">
        <div className="lists-empty-state">
          <h1 id="lists-own-title">{ownListsTitle}</h1>
          <Link to="/lists/new" className="lists-create-button">
            Luo oma lista
          </Link>
        </div>

        {loading && <p role="status">Ladataan listoja...</p>}
        {error && <p role="alert">{error}</p>}
        {ownLists.length > 0 && (
          <ul className="lists-grid">
            {ownLists.map((list) => (
              <ListCard key={list.list_id} list={list} isOwn />
            ))}
          </ul>
        )}
      </section>

      <section className="lists-community" aria-labelledby="lists-community-title">
        <h2 id="lists-community-title">Muiden käyttäjien listat</h2>

        {!loading && !error && communityLists.length === 0 && (
          <p>Muiden käyttäjien julkisia listoja ei vielä ole.</p>
        )}
        {communityLists.length > 0 && (
          <ul className="lists-grid">
            {communityLists.map((list) => <ListCard key={list.list_id} list={list} heading="h3" />)}
          </ul>
        )}
      </section>
    </div>
  )
}

export function MovieLists() {
  const { id } = useParams();
  const result = useLists(`/lists?${new URLSearchParams({ movieId: id })}`);
  const { movie, ownLists = [], communityLists = [] } = result?.data ?? {};

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  let content;
  if (!result) {
    content = <p role="status">Ladataan listoja...</p>;
  } else if (result.error) {
    content = <p role="alert">{result.error}</p>;
  } else if (ownLists.length + communityLists.length === 0) {
    content = <p>Elokuva ei ole yhdelläkään sinulle näkyvällä listalla.</p>;
  } else {
    content = (
      <ul className="lists-grid">
        {ownLists.map((list) => <ListCard key={list.list_id} list={list} isOwn />)}
        {communityLists.map((list) => <ListCard key={list.list_id} list={list} />)}
      </ul>
    );
  }

  return (
    <article className="lists-page" lang="fi">
      <Link to={`/movieownpage/${encodeURIComponent(id)}`} className="list-detail-back-link">
        ← Takaisin elokuvaan
      </Link>
      <header className="list-detail-header">
        <h1>Listat, joilla elokuva on</h1>
        {movie && <p className="list-detail-meta">{movie.title}</p>}
      </header>
      {content}
    </article>
  );
}
