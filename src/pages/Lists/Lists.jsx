import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../api';
import "./Lists.css";

function ListCard({ list, isOwn = false }) {
  const posters = list.preview_movies.slice(0, 3);
  const posterClasses = ['lists-poster-front', 'lists-poster-middle', 'lists-poster-back'];

  let Heading;
  let listOwner;
  if (isOwn) {
    Heading = 'h2';
    if (list.is_private) {
      listOwner = 'Yksityinen';
    } else {
      listOwner = 'Julkinen';
    }
  } else {
    Heading = 'h3';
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

export default function Lists() {
  const [ownLists, setOwnLists] = useState([]);
  const [communityLists, setCommunityLists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    api('/lists')
      .then((data) => {
        if (active) {
          setOwnLists(data.ownLists);
          setCommunityLists(data.communityLists);
        }
      })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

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
            {communityLists.map((list) => <ListCard key={list.list_id} list={list} />)}
          </ul>
        )}
      </section>
    </div>
  )
}
