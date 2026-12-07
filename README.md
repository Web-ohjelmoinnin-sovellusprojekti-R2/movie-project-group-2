# movie-project-group-2
Rate and talk about movies website

# frameworks
CSS: Bootstrap
React-Router
Axios

# API
TMDB movie databse

# How to use
    Make sure Docker Desktop is running.<br>
    Then run: docker compose up --build<br>

    When the services have started, open:<br>

    Frontend: http://localhost:5173/
    Backend:  http://localhost:3000/ 
    Health:   http://localhost:3000/api/health
    TMDB: http://localhost:3000/api/movies/popular

    Stop application:
    docker compose down -v or without -v if you dont want to delete database data

## Running the tests

Use Node.js 24 and run `npm ci` from the project root.

- `npm test` runs the Node tests. The API tests start a local Express server backed by a fresh in-memory PostgreSQL database.
- `npx playwright install chromium` installs the browser for the UI tests. Run `npm run test:browser` to start the test site on port 4175 and run the browser suite. To use an installed Google Chrome, set `PLAYWRIGHT_CHANNEL` to `chrome`.

Both suites run without Docker or a TMDB key. The review, film browsing, and group acceptance tests assert the intended user behavior, including features still under development. The group permission tests propose routes under `/api/groups/:id` for membership and chat.

The review browser tests click each of the five whole stars and verify the saved rating. The API tests also send values such as `4.2` directly to check server-side validation. Separate cases cover the 500-character limit, the private checkbox, and the rewatch checkbox. Group-specific review sharing is marked TODO until the form and API support choosing a group.

## Project scrum
![Project Scrum](docs/images/project_scrum.png)
