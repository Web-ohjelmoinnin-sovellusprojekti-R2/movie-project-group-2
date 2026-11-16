function parsePersonDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null
  }

  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null
  }
  return date
}

export function getPersonAge(birthday, deathday, currentDate = new Date()) {
  const birthDate = parsePersonDate(birthday)
  if (!birthDate) {
    return null
  }

  let endDate = currentDate
  if (deathday) {
    endDate = parsePersonDate(deathday)
    if (!endDate) {
      return null
    }
  }

  if (Number.isNaN(endDate.getTime()) || endDate < birthDate) {
    return null
  }

  let age = endDate.getFullYear() - birthDate.getFullYear()
  if (endDate.getMonth() < birthDate.getMonth()) {
    age = age - 1
  } else if (endDate.getMonth() === birthDate.getMonth()) {
    if (endDate.getDate() < birthDate.getDate()) {
      age = age - 1
    }
  }
  return age
}

export function getFinnishDepartment(department) {
  const departments = {
    Acting: 'Näytteleminen',
    Art: 'Lavastus',
    Camera: 'Kuvaus',
    'Costume & Make-Up': 'Puvustus ja maskeeraus',
    Crew: 'Työryhmä',
    Directing: 'Ohjaus',
    Editing: 'Leikkaus',
    Lighting: 'Valaistus',
    Production: 'Tuotanto',
    Sound: 'Ääni',
    'Visual Effects': 'Visuaaliset tehosteet',
    Writing: 'Käsikirjoitus',
  }

  if (Object.hasOwn(departments, department)) {
    return departments[department]
  } else {
    return 'Ei tiedossa.'
  }
}

function getPopularity(movie) {
  if (Number.isFinite(movie.popularity)) {
    return movie.popularity
  } else {
    return 0
  }
}

export function getPersonMovies(movieCredits) {
  if (!movieCredits) {
    return []
  }

  let credits = []
  if (Array.isArray(movieCredits.cast)) {
    credits = credits.concat(movieCredits.cast)
  }
  if (Array.isArray(movieCredits.crew)) {
    credits = credits.concat(movieCredits.crew)
  }

  const uniqueMovies = new Map()
  for (const movie of credits) {
    if (!movie || !Number.isSafeInteger(movie.id) || movie.id <= 0) {
      continue
    }

    if (!uniqueMovies.has(movie.id)) {
      uniqueMovies.set(movie.id, { ...movie, roles: [] })
    }

    const savedMovie = uniqueMovies.get(movie.id)
    if (movie.character) {
      if (!savedMovie.roles.includes(movie.character)) {
        savedMovie.roles.push(movie.character)
      }
    }
    if (movie.job) {
      if (!savedMovie.roles.includes(movie.job)) {
        savedMovie.roles.push(movie.job)
      }
    }
  }

  const movies = Array.from(uniqueMovies.values())
  movies.sort((first, second) => getPopularity(second) - getPopularity(first))
  return movies
}
