import { useEffect, useLayoutEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { api } from '../../api';
import { useAuth } from '../../AuthProvider';
import ListPoster from './ListPoster';
import './Lists.css';
import './ListDetails.css';

export function ListCard({ list, isOwn = false, heading = 'h2', linkTo }) {

  const Heading = heading;
  const { t } = useTranslation();
  const posters = list.preview_movies.slice(0, 3);
  const posterClasses = ['lists-poster-front', 'lists-poster-middle', 'lists-poster-back'];

  const listOwner = isOwn ? t(list.is_private ? 'lists.private' : 'lists.public') : list.nickname;
  const movieCountLabel = t(list.movie_count === 1 ? 'lists.movieOne' : 'lists.movieOther');

  let posterContent;
  if (posters.length === 0) {
    posterContent = <span className="lists-no-movies">{t('lists.noMovies')}</span>;
  } else {
    posterContent = posters.map((movie, index) => (
      <ListPoster
        key={movie.movie_id}
        posterPath={movie.poster_path}
        className={`lists-poster ${posterClasses[index]}`}
        alt={t('lists.posterAlt', { title: movie.title })}
        fallback={(
          <span className={`lists-poster lists-poster-fallback ${posterClasses[index]}`}>
            {movie.title}
          </span>
        )}
      />
    ));
  }
  
//<Link to={linkTo || `/lists/${list.list_id}`} className="lists-card-link" aria-label={list.title}>
  return (
    <li className="lists-card">
      <Link to={linkTo || `/lists/${list.list_id}`} className="lists-card-link" aria-label={list.title}>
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
  );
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

export function RecentLists() {
  const { t } = useTranslation();
  const result = useLists('/lists/recent');
  const lists = result?.data ?? [];

  return (
    <section className="card" aria-labelledby="recent-lists-title">
      <div className="home-movies__heading">
        <h2 id="recent-lists-title">{t('header.recentLists')}</h2>
      </div>

      {!result && <p role="status">{t('lists.loading')}</p>}
      {result?.error && <p role="alert">{t('header.recentListsError')}</p>}
      {result?.data && lists.length === 0 && <p>{t('header.noRecentLists')}</p>}
      {lists.length > 0 && (
        <ul className="home-movies__list" role="list">
          {lists.map((list) => <ListCard key={list.list_id} list={list} heading="h3" />)}
        </ul>
      )}
    </section>
  );
}

export default function Lists() {
  const { t, i18n } = useTranslation();
  const { user, loading: authLoading } = useAuth();
  const result = useLists();
  const { ownLists = [], communityLists = [] } = result?.data ?? {};
  const loading = result === null;
  const error = result?.error;
  let ownListsHeading = 'lists.ownLists';
  if (!authLoading && !user) {
    ownListsHeading = 'lists.signInToViewOwnLists';
  } else if (user && !loading && !error && ownLists.length === 0) {
    ownListsHeading = 'lists.noOwnLists';
  }

  return (
    <div className="lists-page" lang={i18n.resolvedLanguage || 'fi'}>
      <section className="lists-own" aria-labelledby="lists-own-title">
        <div className="lists-empty-state">
          <h1 id="lists-own-title">{t(ownListsHeading)}</h1>
          {!authLoading && (
            <Link to={user ? '/lists/new' : '/register'} className="lists-create-button">
              {t('lists.createOwnList')}
            </Link>
          )}
        </div>

        {user && ownLists.length > 0 && (
          <ul className="lists-grid">
            {ownLists.map((list) => (
              <ListCard key={list.list_id} list={list} isOwn />
            ))}
          </ul>
        )}
      </section>

      <section className="lists-community" aria-labelledby="lists-community-title">
        <h2 id="lists-community-title">{t('lists.communityLists')}</h2>
        {loading && <p role="status">{t('lists.loading')}</p>}
        {error && <p role="alert">{error}</p>}

        {!loading && !error && communityLists.length === 0 && (
          <p>{t('lists.noCommunityLists')}</p>
        )}
        {communityLists.length > 0 && (
          <ul className="lists-grid">
            {communityLists.map((list) => <ListCard key={list.list_id} list={list} heading="h3" />)}
          </ul>
        )}
      </section>
    </div>
  );
}

export function MovieLists() {
  const { id } = useParams();
  const { t, i18n } = useTranslation();
  const result = useLists(`/lists?${new URLSearchParams({ movieId: id })}`);
  const { movie, ownLists = [], communityLists = [] } = result?.data ?? {};

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  let content;
  if (!result) {
    content = <p role="status">{t('lists.loading')}</p>;
  } else if (result.error) {
    content = <p role="alert">{result.error}</p>;
  } else if (ownLists.length + communityLists.length === 0) {
    content = <p>{t('lists.noListsForMovie')}</p>;
  } else {
    content = (
      <ul className="lists-grid">
        {ownLists.map((list) => <ListCard key={list.list_id} list={list} isOwn />)}
        {communityLists.map((list) => <ListCard key={list.list_id} list={list} />)}
      </ul>
    );
  }

  return (
    <article className="lists-page" lang={i18n.resolvedLanguage || 'fi'}>
      <Link to={`/movieownpage/${encodeURIComponent(id)}`} className="list-detail-back-link">
        ← {t('lists.backToMovie')}
      </Link>
      <header className="list-detail-header">
        <h1>{t('lists.listsForMovie')}</h1>
        {movie && <p className="list-detail-meta">{movie.title}</p>}
      </header>
      {content}
    </article>
  );
}
