import { useEffect, useState } from 'react';
import axios from 'axios';
import { Link, useNavigate, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { api } from '../../api';
import ListPoster from './ListPoster';
import './Lists.css';
import './NewList.css';


function MovieDetails({ movie }) {
  const { t } = useTranslation();

  return (
    <>
      <ListPoster
        posterPath={movie.poster_path}
        className="new-list-result-poster"
        alt={t('newList.posterAlt', { title: movie.title })}
        fallback={(
          <div className="new-list-result-poster new-list-result-no-poster" aria-hidden="true">
            {t('newList.noPoster')}
          </div>
        )}
      />
      <div className="new-list-result-details">
        <span className="new-list-result-title">{movie.title}</span>
        {movie.release_date && <span>{movie.release_date.slice(0, 4)}</span>}
      </div>
    </>
  );
}

export default function NewList({ list }) {
  const { groupId } = useParams();
  if (groupId && !list) {
    return <NewGroupList key={groupId} groupId={groupId} />;
  }
  return <ListForm groupId={groupId} list={list} />;
}

function NewGroupList({ groupId }) {
  const { t, i18n } = useTranslation();
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    api(`/groups/${encodeURIComponent(groupId)}`, { signal: controller.signal })
      .then(({ group }) => {
        if (!controller.signal.aborted) {
          setResult({ group });
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setResult({ error: error.message });
        }
      });
    return () => controller.abort();
  }, [groupId]);

  if (result?.group?.is_admin) {
    return <ListForm groupId={groupId} groupName={result.group.name} />;
  }

  let status;
  if (!result) {
    status = <p role="status">{t('newList.groupLoading')}</p>;
  } else if (result.error) {
    status = <p role="alert">{result.error}</p>;
  } else {
    status = <p role="alert">{t('lists.groupAdminOnly')}</p>;
  }

  return (
    <div className="lists-page new-list-page" lang={i18n.resolvedLanguage || 'fi'}>
      {status}
      <Link to={`/groups/${groupId}`}>← {t('lists.backToLists')}</Link>
    </div>
  );
}

function ListForm({ list, groupId, groupName }) {
  const isNewGroupList = Boolean(groupId) && !list;
  const { t, i18n } = useTranslation();
  const tmdbLang = i18n.resolvedLanguage === 'en' ? 'en-US' : 'fi-FI';
  const navigate = useNavigate();
  let listPath = '/lists';
  let returnPath = listPath;
  let saveMethod = 'POST';
  let heading = t('newList.title');

  if (groupId) {
    returnPath = `/groups/${groupId}`;
    listPath = `${returnPath}/lists`;
  }

  if (list) {
    listPath = `${listPath}/${list.list_id}`;
    returnPath = listPath;
    saveMethod = 'PUT';
    heading = t('newList.editTitle');
  } else if (isNewGroupList) {
    heading = t('newList.groupTitle', { groupName });
  }

  const [title, setTitle] = useState(list?.title ?? '');
  const [description, setDescription] = useState(list?.description ?? '');
  const [visibility, setVisibility] = useState(list?.is_private ? 'private' : 'public');
  const [pendingAction, setPendingAction] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const [query, setQuery] = useState('');
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [selectedMovies, setSelectedMovies] = useState(() => (
    (list?.movies ?? []).map(({ movie_id, ...movie }) => ({ ...movie, id: movie_id }))
  ));
  const busy = pendingAction !== null;

  const handleSave = async () => {
    if (busy) return;
    if (!title.trim() || title.trim().length > 150) {
      setSaveError('titleLength');
      return;
    }

    setPendingAction('save');
    setSaveError(null);
    try {
      const input = {
        title: title.trim(),
        description,
        movieIds: selectedMovies.map((movie) => movie.id),
      };
      if (!isNewGroupList) {
        input.is_private = visibility === 'private';
      }
      await api(listPath, {
        method: saveMethod,
        body: JSON.stringify(input),
      });
      navigate(returnPath, { replace: Boolean(list) });
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setPendingAction(null);
    }
  };

  const handleDelete = async () => {
    if (!list || busy) return;

    setPendingAction('delete');
    setSaveError(null);
    try {
      await api(listPath, { method: 'DELETE' });
      navigate(groupId ? `/groups/${groupId}` : '/lists', { replace: true });
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setPendingAction(null);
    }
  };

  const handleAddMovie = (movie) => {
    setSelectedMovies((currentMovies) => {
      if (currentMovies.some((selectedMovie) => selectedMovie.id === movie.id)) {
        return currentMovies;
      }

      return [...currentMovies, movie];
    });
  };

  const handleRemoveMovie = (movieId) => {
    setSelectedMovies((currentMovies) => currentMovies.filter((movie) => movie.id !== movieId));
  };

  const handleSearch = async (event) => {
    event.preventDefault();
    const searchQuery = query.trim();

    if (!searchQuery || loading || busy) {
      return;
    }

    setLoading(true);
    setError(null);
    setMovies([]);
    setHasSearched(true);

    try {
      const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/search`, {
        params: {
          query: searchQuery,
          language: tmdbLang,
        },
      });
      setMovies(response.data);
    } catch (err) {
      setError(err.response?.data?.error?.message || err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="lists-page new-list-page" lang={i18n.resolvedLanguage || 'fi'}>
      <h1>{heading}</h1>

      <div className="new-list-details">
        <div className="new-list-settings">
          <div className="new-list-field">
            <label htmlFor="new-list-name">{t('newList.listName')}</label>
            <input
              id="new-list-name"
              name="listName"
              type="text"
              placeholder={t('newList.listNamePlaceholder')}
              maxLength={150}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              disabled={busy}
              required
            />
          </div>

          {!isNewGroupList && (
            <div className="new-list-field">
              <label htmlFor="new-list-visibility">{t('newList.visibility')}</label>
              <select
                id="new-list-visibility"
                name="visibility"
                value={visibility}
                onChange={(event) => setVisibility(event.target.value)}
                disabled={busy}
              >
                <option value="public">{t('newList.public')}</option>
                <option value="private">{t('newList.private')}</option>
              </select>
            </div>
          )}
        </div>

        <div className="new-list-field new-list-description">
          <label htmlFor="new-list-description">{t('newList.description')}</label>
          <textarea
            id="new-list-description"
            name="description"
            placeholder={t('newList.descriptionPlaceholder')}
            rows={5}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            disabled={busy}
          />
        </div>
      </div>

      <div className="new-list-movies-layout">
        <section className="new-list-movie-search" aria-labelledby="new-list-search-title">
          <h2 id="new-list-search-title">{t('newList.searchMovies')}</h2>
          <form className="new-list-search-row" onSubmit={handleSearch}>
            <input
              type="search"
              name="movieSearch"
              aria-label={t('newList.searchAriaLabel')}
              placeholder={t('newList.searchPlaceholder')}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              disabled={busy}
            />
            <button type="submit" className="new-list-button new-list-button-primary" disabled={loading || busy}>
              {loading ? t('newList.searching') : t('newList.search')}
            </button>
          </form>

          <div className="new-list-search-results">
            {!hasSearched && <p>{t('newList.searchHint')}</p>}
            {loading && <p role="status">{t('newList.loadingMovies')}</p>}
            {error && <p role="alert">{error}</p>}
            {!loading && !error && hasSearched && movies.length === 0 && (
              <p role="status">{t('newList.noMoviesFound')}</p>
            )}
            {!loading && !error && movies.length > 0 && (
              <ul className="new-list-result-list">
                {movies.map((movie) => {
                  const isAdded = selectedMovies.some((selectedMovie) => selectedMovie.id === movie.id);
                  return (
                    <li key={movie.id} className="new-list-result">
                      <MovieDetails movie={movie} />
                      <button
                        type="button"
                        className="new-list-button new-list-button-secondary"
                        onClick={() => handleAddMovie(movie)}
                        disabled={isAdded || busy}
                      >
                        {isAdded ? t('newList.added') : t('newList.add')}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        <div className="new-list-actions">
          {list && (
            <button
              type="button"
              className="new-list-button new-list-button-danger"
              onClick={handleDelete}
              disabled={busy}
            >
              {t(pendingAction === 'delete' ? 'newList.deleting' : 'newList.delete')}
            </button>
          )}
          <button
            type="button"
            className="new-list-button new-list-button-secondary"
            onClick={() => navigate(returnPath, { replace: Boolean(list) })}
            disabled={busy}
          >
            {t('newList.cancel')}
          </button>
          <button
            type="button"
            className="new-list-button new-list-button-primary"
            onClick={handleSave}
            disabled={busy}
          >
            {t(pendingAction === 'save' ? 'newList.saving' : 'newList.save')}
          </button>
        </div>
      </div>

      {saveError && (
        <p className="new-list-save-error" role="alert">
          {t(`newList.errors.${saveError}`, { defaultValue: saveError })}
        </p>
      )}

      <section className="new-list-added-movies" aria-labelledby="new-list-added-title">
        <div className="new-list-added-heading">
          <h2 id="new-list-added-title">{t('newList.addedMovies')}</h2>
          <span aria-live="polite">
            {selectedMovies.length} {selectedMovies.length === 1 ? t('newList.movieOne') : t('newList.movieOther')}
          </span>
        </div>
        {selectedMovies.length === 0 ? (
          <div className="new-list-movies-empty">
            <p>{t('newList.noAddedMovies')}</p>
          </div>
        ) : (
          <ul className="new-list-selected-list">
            {selectedMovies.map((movie) => (
              <li key={movie.id} className="new-list-result">
                <MovieDetails movie={movie} />
                <button
                  type="button"
                  className="new-list-button new-list-button-secondary"
                  aria-label={t('newList.removeAriaLabel', { title: movie.title })}
                  onClick={() => handleRemoveMovie(movie.id)}
                  disabled={busy}
                >
                  {t('newList.remove')}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
