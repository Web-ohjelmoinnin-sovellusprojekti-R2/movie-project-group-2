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

`npm test` runs the Node tests. The API tests start a local Express server backed by a fresh in-memory PostgreSQL database.

The tests run without Docker or a TMDB key. The group permission tests cover membership and chat under `/api/groups/:id`.

The review API tests cover rating validation, the 500-character limit, privacy, and rewatch status. Group-specific review sharing is marked TODO until the form and API support choosing a group.

## Project scrum
![Project Scrum](docs/images/project_scrum.png)
