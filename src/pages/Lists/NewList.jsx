import { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router';
import { api } from '../../api';
import './Lists.css';
import './NewList.css';

function MovieDetails({ movie }) {
  let poster;
  if (movie.poster_path) {
    poster = (
      <img
        className="new-list-result-poster"
        src={`https://image.tmdb.org/t/p/w185${movie.poster_path}`}
        alt={`${movie.title} - juliste`}
        loading="lazy"
      />
    );
  } else {
    poster = (
      <div className="new-list-result-poster new-list-result-no-poster" aria-hidden="true">
        Ei julistetta
      </div>
    );
  }

  return (
    <>
      {poster}
      <div className="new-list-result-details">
        <span className="new-list-result-title">{movie.title}</span>
        {movie.release_date && <span>{movie.release_date.slice(0, 4)}</span>}
      </div>
    </>
  )
}

export default function NewList() {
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
      setSaveError('Listan nimen on oltava 1–150 merkkiä.');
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

    if (!searchQuery || loading) {
      return;
    }

    setLoading(true);
    setError(null);
    setMovies([]);
    setHasSearched(true);

    try {
      const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/search?query=${encodeURIComponent(searchQuery)}`);
      setMovies(response.data);
    } catch (err) {
      setError(err.response?.data?.error?.message || err.message);
    } finally {
      setLoading(false);
    }
  };

  let searchButtonLabel;
  if (loading) {
    searchButtonLabel = 'Haetaan...';
  } else {
    searchButtonLabel = 'Hae';
  }

  let saveButtonLabel;
  if (saving) {
    saveButtonLabel = 'Saving...';
  } else {
    saveButtonLabel = 'Save';
  }

  let movieCountLabel;
  if (selectedMovies.length === 1) {
    movieCountLabel = 'elokuva';
  } else {
    movieCountLabel = 'elokuvaa';
  }

  let selectedMoviesContent;
  if (selectedMovies.length === 0) {
    selectedMoviesContent = (
      <div className="new-list-movies-empty">
        <p>Ei lisättyjä elokuvia</p>
      </div>
    );
  } else {
    selectedMoviesContent = (
      <ul className="new-list-selected-list">
        {selectedMovies.map((movie) => (
          <li key={movie.id} className="new-list-result">
            <MovieDetails movie={movie} />
            <button
              type="button"
              className="new-list-button new-list-button-secondary"
              aria-label={`Poista ${movie.title} listalta`}
              onClick={() => handleRemoveMovie(movie.id)}
              disabled={saving}
            >
              Poista
            </button>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="lists-page new-list-page" lang="fi">
      <h1>Uusi Lista</h1>

      <div className="new-list-details">
        <div className="new-list-settings">
          <div className="new-list-field">
            <label htmlFor="new-list-name">Listan nimi</label>
            <input
              id="new-list-name"
              name="listName"
              type="text"
              placeholder="Anna listalle nimi"
              maxLength={150}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              disabled={saving}
              required
            />
          </div>

          <div className="new-list-field">
            <label htmlFor="new-list-visibility">Kuka voi nähdä</label>
            <select
              id="new-list-visibility"
              name="visibility"
              value={visibility}
              onChange={(event) => setVisibility(event.target.value)}
              disabled={saving}
            >
              <option value="public">Julkinen</option>
              <option value="private">Yksityinen</option>
            </select>
          </div>
        </div>

        <div className="new-list-field new-list-description">
          <label htmlFor="new-list-description">Kuvaus</label>
          <textarea
            id="new-list-description"
            name="description"
            placeholder="Kirjoita listan kuvaus..."
            rows={5}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            disabled={saving}
          />
        </div>
      </div>

      <div className="new-list-movies-layout">
        <section className="new-list-movie-search" aria-labelledby="new-list-search-title">
          <h2 id="new-list-search-title">Hae elokuvia</h2>
          <form className="new-list-search-row" onSubmit={handleSearch}>
            <input
              type="search"
              name="movieSearch"
              aria-label="Hae elokuvaa nimellä"
              placeholder="Hae elokuvan nimellä..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              disabled={saving}
            />
            <button type="submit" className="new-list-button new-list-button-primary" disabled={loading || saving}>
              {searchButtonLabel}
            </button>
          </form>

          <div className="new-list-search-results">
            {!hasSearched && <p>Hakutulokset näkyvät tässä.</p>}
            {loading && <p role="status">Ladataan elokuvia...</p>}
            {error && <p role="alert">{error}</p>}
            {!loading && !error && hasSearched && movies.length === 0 && (
              <p role="status">Elokuvia ei löytynyt.</p>
            )}
            {!loading && !error && movies.length > 0 && (
              <ul className="new-list-result-list">
                {movies.map((movie) => {
                  const isAdded = selectedMovies.some((selectedMovie) => selectedMovie.id === movie.id);
                  let addButtonLabel;
                  if (isAdded) {
                    addButtonLabel = 'Lisätty';
                  } else {
                    addButtonLabel = 'Lisää';
                  }

                  return (
                    <li key={movie.id} className="new-list-result">
                      <MovieDetails movie={movie} />
                      <button
                        type="button"
                        className="new-list-button new-list-button-secondary"
                        onClick={() => handleAddMovie(movie)}
                        disabled={isAdded || saving}
                      >
                        {addButtonLabel}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </section>

        <div className="new-list-actions" lang="en">
          <button
            type="button"
            className="new-list-button new-list-button-secondary"
            onClick={() => navigate('/lists')}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="button"
            className="new-list-button new-list-button-primary"
            onClick={handleSave}
            disabled={saving}
          >
            {saveButtonLabel}
          </button>
        </div>
      </div>

      {saveError && <p className="new-list-save-error" role="alert">{saveError}</p>}

      <section className="new-list-added-movies" aria-labelledby="new-list-added-title">
        <div className="new-list-added-heading">
          <h2 id="new-list-added-title">Lisätyt elokuvat</h2>
          <span aria-live="polite">
            {selectedMovies.length} {movieCountLabel}
          </span>
        </div>
        {selectedMoviesContent}
      </section>
    </div>
  )
}
