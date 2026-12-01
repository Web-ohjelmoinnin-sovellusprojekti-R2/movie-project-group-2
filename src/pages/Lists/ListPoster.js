import { createElement } from 'react';

export default function ListPoster({ posterPath, className, alt, fallback }) {
  if (!posterPath) return fallback;

  return createElement('img', {
    className,
    src: `https://image.tmdb.org/t/p/w185${posterPath}`,
    alt,
    loading: 'lazy',
  });
}
