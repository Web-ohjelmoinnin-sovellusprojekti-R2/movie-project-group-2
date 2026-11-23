import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useListDetails } from './useListDetails';
import './Lists.css';
import './ListDetails.css';

function ListMovies({ movies }) {
  const { t } = useTranslation();

  if (movies.length === 0) {
    return <p>{t('lists.detailNoMovies')}</p>;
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
          poster = <div className="list-detail-poster list-detail-poster-fallback">{t('newList.noPoster')}</div>;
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
  const { t, i18n } = useTranslation();
  const result = useListDetails(id);

  let content;
  if (!result) {
    content = <p role="status">{t('lists.detailLoading')}</p>;
  } else if (result.error) {
    content = <p role="alert">{result.error}</p>;
  } else {
    const { list } = result;
    const visibility = t(list.is_private ? 'lists.private' : 'lists.public');

    content = (
      <>
        <header className="list-detail-header">
          <div className="list-detail-heading">
            <div>
              <h1>{list.title}</h1>
              <p className="list-detail-meta">{list.nickname} · {visibility}</p>
            </div>
            {list.is_owner && (
              <Link to={`/lists/${list.list_id}/edit`} className="lists-create-button list-detail-edit-link">
                {t('lists.editOrDelete')}
              </Link>
            )}
          </div>
          {list.description && <p className="list-detail-description">{list.description}</p>}
        </header>
        <section aria-labelledby="list-detail-movies-title">
          <h2 id="list-detail-movies-title">{t('lists.detailMovies', { count: list.movies.length })}</h2>
          <ListMovies movies={list.movies} />
        </section>
      </>
    );
  }

  return (
    <article className="lists-page list-detail-page" lang={i18n.resolvedLanguage || 'fi'}>
      <Link to="/lists" className="list-detail-back-link">← {t('lists.backToLists')}</Link>
      {content}
    </article>
  );
}
