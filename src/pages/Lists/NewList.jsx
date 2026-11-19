import { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { api } from '../../api';
import './Lists.css';
import './NewList.css';

function MovieDetails({ movie }) {
  const { t } = useTranslation();

  return (
    <>
      {movie.poster_path ? (
        <img
          className="new-list-result-poster"
          src={`https://image.tmdb.org/t/p/w185${movie.poster_path}`}
          alt={t('newList.posterAlt', { title: movie.title })}
          loading="lazy"
        />
      ) : (
        <div className="new-list-result-poster new-list-result-no-poster" aria-hidden="true">
          {t('newList.noPoster')}
        </div>
      )}
      <div className="new-list-result-details">
        <span className="new-list-result-title">{movie.title}</span>
        {movie.release_date && <span>{movie.release_date.slice(0, 4)}</span>}
      </div>
    </>
  );
}

export default function NewList() {
  const { t, i18n } = useTranslation();
  const tmdbLang = i18n.resolvedLanguage === 'en' ? 'en-US' : 'fi-FI';
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState('public');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [query, setQuery] = useState('');
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [selectedMovies, setSelectedMovies] = useState([]);

  const handleSave = async () => {
    if (saving) return;
    if (!title.trim() || title.trim().length > 150) {
      setSaveError('titleLength');
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      await api('/lists', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          description,
          is_private: visibility === 'private',
          movieIds: selectedMovies.map((movie) => movie.id),
        }),
      });
      navigate('/lists');
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleAddMovie = (movie) => {
    setSelectedMovies((currentMovies) => (
      currentMovies.some((selectedMovie) => selectedMovie.id === movie.id)
        ? currentMovies
        : [...currentMovies, movie]
    ));
  };

  const handleRemoveMovie = (movieId) => {
    setSelectedMovies((currentMovies) => currentMovies.filter((movie) => movie.id !== movieId));
  };

  const handleSearch = async (event) => {
    event.preventDefault();
    const searchQuery = query.trim();

    if (!searchQuery || loading) {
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
      <h1>{t('newList.title')}</h1>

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
              disabled={saving}
              required
            />
          </div>

          <div className="new-list-field">
            <label htmlFor="new-list-visibility">{t('newList.visibility')}</label>
            <select
              id="new-list-visibility"
              name="visibility"
              value={visibility}
              onChange={(event) => setVisibility(event.target.value)}
              disabled={saving}
            >
              <option value="public">{t('newList.public')}</option>
              <option value="private">{t('newList.private')}</option>
            </select>
          </div>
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
            disabled={saving}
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
              disabled={saving}
            />
            <button type="submit" className="new-list-button new-list-button-primary" disabled={loading || saving}>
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
                        disabled={isAdded || saving}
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
          <button
            type="button"
            className="new-list-button new-list-button-secondary"
            onClick={() => navigate('/lists')}
            disabled={saving}
          >
            {t('newList.cancel')}
          </button>
          <button
            type="button"
            className="new-list-button new-list-button-primary"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? t('newList.saving') : t('newList.save')}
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
                  disabled={saving}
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