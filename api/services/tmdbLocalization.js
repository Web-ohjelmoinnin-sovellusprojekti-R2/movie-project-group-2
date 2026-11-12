function hasText(value) {
  return typeof value === 'string' && value.trim().length > 0
}

export async function fetchEnglishFallback(url, token) {
  const englishUrl = new URL(url)
  englishUrl.searchParams.set('language', 'en-US')
  // The Finnish response already includes the detail page's translations.
  const appended = englishUrl.searchParams.get('append_to_response')
  if (appended) {
    englishUrl.searchParams.set('append_to_response', appended.split(',').filter(value => value !== 'translations').join(','))
  }

  try {
    const response = await fetch(englishUrl, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(3000),
    })
    return response.ok ? await response.json() : null
  } catch {
    return null
  }
}

function localizeEntries(entities, englishEntities, field, originalField) {
  const englishById = new Map(englishEntities.map(entity => [entity.id, entity]))
  for (const entity of entities) {
    const translations = entity.translations?.translations
    const finnish = translations?.find(translation => (
      translation.iso_639_1 === 'fi' && hasText(translation.data?.[field])
    ))?.data[field]

    if (hasText(finnish)) {
      entity[field] = finnish
      continue
    }
    if (field === 'title' && entity.original_language === 'fi' && hasText(entity[field])) {
      continue
    }

    // Bulk credits expose original names/titles but no translation records.
    // Merge the English response by ID instead of looking up every credit.
    if (translations || !hasText(entity[field]) || entity[field] === entity[originalField]) {
      const english = englishById.get(entity.id)?.[field]
      if (hasText(english)) entity[field] = english
    }
  }
  return entities
}

export function localizeMovieTitles(movies, englishMovies = []) {
  return localizeEntries(movies, englishMovies, 'title', 'original_title')
}

export function localizePersonNames(people, englishPeople = []) {
  return localizeEntries(people, englishPeople, 'name', 'original_name')
}
