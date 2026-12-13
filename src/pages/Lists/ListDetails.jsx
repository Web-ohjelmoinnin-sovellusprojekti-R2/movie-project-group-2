import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import ListPoster from './ListPoster';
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
      {movies.map((movie) => (
        <li key={movie.movie_id} className="lists-card">
          <Link to={`/movieownpage/${movie.movie_id}`} className="lists-card-link" aria-label={movie.title}>
            <ListPoster
              posterPath={movie.poster_path}
              className="list-detail-poster"
              alt=""
              fallback={(
                <div className="list-detail-poster list-detail-poster-fallback">
                  {t('newList.noPoster')}
                </div>
              )}
            />
            <p className="lists-card-title">{movie.title}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function ListDetails() {
//const { id } = useParams();
  const { id, groupId } = useParams();
  const path = groupId ? `/groups/${groupId}/lists/${id}` : undefined;
  const { t, i18n } = useTranslation();
//const result = useListDetails(id);
  const result = useListDetails(id, path);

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
//<Link to={`/lists/${list.list_id}/edit`} className="lists-create-button list-detail-edit-link">
              <Link to={groupId? `/groups/${groupId}/lists/${list.list_id}/edit` : `/lists/${list.list_id}/edit`} className="lists-create-button list-detail-edit-link">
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
      <Link to={groupId ? `/groups/${groupId}` : '/lists'}className="list-detail-back-link">← {t('lists.backToLists')}</Link>
      {content}
    </article>
  );
}
