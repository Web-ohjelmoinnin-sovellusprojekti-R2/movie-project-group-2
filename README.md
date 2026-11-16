# movie-project-group-2
Rate and talk about movies website

# frameworks
CSS: Bootstrap <br>
React-Router <br>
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
    