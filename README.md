# movie-project-group-2
Rate and talk about movies website

**Live Demo:** [https://witty-mushroom-07acb9b03.5.azurestaticapps.net/](https://witty-mushroom-07acb9b03.5.azurestaticapps.net/)


## Features

- **Browse & filter movies:** Search films and filter by genre, release year and sorting options using the TMDB API.
- **Movie & person pages:** View movie details, ratings, cast and crew and actor/director filmographies.
- **User accounts & profile:** Register, sign in securely with HttpOnly JWT cookies and edit nickname, email, avatar and password.
- **Reviews & ratings:** Rate movies (0.5–5 stars), write public or private reviews and mark rewatches.
- **Custom lists & Watchlist:** Create, edit and share public or private movie lists and save movies to a personal Watchlist.
- **Groups and chat:** Create or join groups, manage members and shared group lists, and chat live.
- **Multilingual UI:** Full support for Finnish (FI) and English (EN) with i18next.
- **AI Assistant:** Get movie recommendations by mood, remembered scene, or your own review history and save them straight to your Watchlist.


## Tech Stack

- **Frontend:** React, Vite, React Router, Bootstrap, Axios, i18next (FI / EN)
- **Backend:** Node.js, Express, Zod, Helmet, Argon2, JWT (jsonwebtoken), express-rate-limit, Socket.IO
- **Database:** PostgreSQL (Azure Database for PostgreSQL Flexible Server)
- **External APIs:** The Movie Database (TMDB), Google Gemini API
- **DevOps & Hosting:** Docker, GitHub Actions, Azure Static Web Apps, Azure App Service
- **Testing:** node:test, PGlite, ESLint

## How to use

1. Make sure **Docker Desktop** is running.
2. Copy the example environment file and fill in your own secrets (`JWT_SECRET` at least 32 characters, `TMDB_READ_TOKEN` and `GEMINI_API_KEY` for the AI assistant):
   ```bash
   cp .env.example .env
   ```
3. Build and start the containers:
   ```bash
   docker compose up --build
   ```
4. Once the services are running, open:
   - **Frontend:** http://localhost:5173/
   - **Backend:** http://localhost:3000/
   - **Health check:** http://localhost:3000/api/health
   - **TMDB endpoint:** http://localhost:3000/api/movies/popular
5. To stop the application:
   ```bash
   docker compose down
   ```

## Running the tests

Use Node.js 24 and run `npm ci` from the project root.

`npm test` runs the Node tests. The API tests start a local Express server backed by a fresh in-memory PostgreSQL database.

The tests run without Docker or a TMDB key. The group permission tests cover membership and chat under `/api/groups/:id`.

The review API tests cover rating validation, the 500-character limit, privacy, and rewatch status. Group-specific review sharing is marked TODO until the form and API support choosing a group.

## Documentation

- [Tekninen määrittely](docs/tekninen-maarittely.md) (architecture, UI routes, ER diagram, security and REST API)

- [Vaatimusmäärittely](docs/Vaatimusmaarittely.md) (requirements specification, user roles and scope)

## Project scrum
![Project Scrum](docs/images/project_scrum.png)
