import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { api } from '../../api'

export default function RecentReviews() {
  const { t, i18n } = useTranslation()
  const [result, setResult] = useState(null)
  const language = i18n.resolvedLanguage === 'en' ? 'en-US' : 'fi-FI'
  const currentResult = result?.language === language ? result : null
  const reviews = currentResult?.reviews ?? []
  const formatRating = new Intl.NumberFormat(i18n.resolvedLanguage)

  useEffect(() => {
    const controller = new AbortController()
    api(`/reviews/recent?language=${language}`, { signal: controller.signal })
      .then((reviews) => {
        if (!controller.signal.aborted) setResult({ language, reviews })
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ language, error: true })
      })

    return () => controller.abort()
  }, [language])

  return (
    <section className="card" aria-labelledby="recent-reviews-title">
      <div className="home-movies__heading">
        <h2 id="recent-reviews-title">{t('header.recentReviews')}</h2>
      </div>

      {!currentResult && <p role="status">{t('header.loadingRecentReviews')}</p>}
      {currentResult?.error && <p role="alert">{t('header.recentReviewsError')}</p>}
      {currentResult?.reviews && reviews.length === 0 && <p>{t('header.noRecentReviews')}</p>}
      {reviews.length > 0 && (
        <ul className="home-reviews__list" role="list">
          {reviews.map((review) => (
            <li key={review.log_id}>
              <Link className="home-reviews__link" to={`/movieownpage/${review.movie_id}`}>
                <span className="home-reviews__poster" aria-hidden="true">
                  {review.movie?.poster_path && (
                    <img
                      key={review.movie.poster_path}
                      src={`https://image.tmdb.org/t/p/w92${review.movie.poster_path}`}
                      alt=""
                      loading="lazy"
                      onError={(event) => { event.currentTarget.hidden = true }}
                    />
                  )}
                </span>
                <div className="home-reviews__content">
                  <h3>{review.movie?.title ?? t('header.reviewMovieFallback', { id: review.movie_id })}</h3>
                  <div className="home-reviews__meta">
                    <span>{review.nickname}</span>
                    {review.rating != null && (
                      <span>
                        <span aria-hidden="true">★ </span>
                        {t('header.reviewRating', { rating: formatRating.format(review.rating) })}
                      </span>
                    )}
                  </div>
                  {review.review_text && <p className="home-reviews__excerpt">{review.review_text}</p>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
