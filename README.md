# movie-project-group-2
Rate and talk about movies website

**Live Demo:** [https://witty-mushroom-07acb9b03.5.azurestaticapps.net/](https://witty-mushroom-07acb9b03.5.azurestaticapps.net/)


## Features

- **Browse & filter movies:** Search films and filter by genre, release year and sorting options using the TMDB API.
- **Movie & person pages:** View movie details, ratings, cast and crew and actor/director filmographies.
- **User accounts & profile:** Register, sign in securely with HttpOnly JWT cookies and edit nickname, email, avatar and password.
- **Reviews & ratings:** Rate movies (0.5–5 stars), write public or private reviews and mark rewatches.
- **Custom lists & Watchlist:** Create, edit and share public or private movie lists and save movies to a personal Watchlist.
- **Groups:** Collaborate and share movie interests in user groups.
- **Multilingual UI:** Full support for Finnish (FI) and English (EN) with i18next.


## Tech Stack

- **Frontend:** React, Vite, React Router, Bootstrap, Axios, i18next (FI / EN)
- **Backend:** Node.js, Express, Zod, Helmet, Argon2, JWT (jsonwebtoken), express-rate-limit
- **Database:** PostgreSQL (Azure Database for PostgreSQL Flexible Server)
- **External APIs:** The Movie Database (TMDB)
- **DevOps & Hosting:** Docker, GitHub Actions, Azure Static Web Apps, Azure App Service
- **Testing:** node:test, PGlite, Playwright, ESLint

## How to use

1. Make sure **Docker Desktop** is running.
2. Copy the example environment file and fill in your own secrets (`JWT_SECRET` at least 32 characters and `TMDB_READ_TOKEN`):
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

- `npm test` runs the Node tests. The API tests start a local Express server backed by a fresh in-memory PostgreSQL database.
- `npx playwright install chromium` installs the browser for the UI tests. Run `npm run test:browser` to start the test site on port 4175 and run the browser suite. To use an installed Google Chrome, set `PLAYWRIGHT_CHANNEL` to `chrome`.

Both suites run without Docker or a TMDB key. The review, film browsing, and group acceptance tests assert the intended user behavior, including features still under development. The group permission tests propose routes under `/api/groups/:id` for membership and chat.

The review browser tests click each of the five whole stars and verify the saved rating. The API tests also send values such as `4.2` directly to check server-side validation. Separate cases cover the 500-character limit, the private checkbox, and the rewatch checkbox. Group-specific review sharing is marked TODO until the form and API support choosing a group.

## Documentation

- [Tekninen määrittely](docs/tekninen-maarittely.md) (architecture, UI routes, ER diagram, security & REST API)

## Project scrum
![Project Scrum](docs/images/project_scrum.png)
