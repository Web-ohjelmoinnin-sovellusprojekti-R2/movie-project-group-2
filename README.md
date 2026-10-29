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

    Frontend: http://localhost:5173/ <br>
    Backend:  http://localhost:3000/ <br>
    Health:   http://localhost:3000/api/health <br>

    Stop application: <br>
    docker compose down -v or without -v if you dont want to delete database data
    
# ER Diagram

```mermaid
---
config:
  layout: dagre
  er:
    rankSpacing: 140
---
erDiagram
    Users{
        int user_id PK
        string nickname 
        string avatar_url
        string email UK 
        string password_hash
        timestamp created_at 
    }   

    Groups{
        int group_id PK
        string group_name
        boolean is_private
        int max_members
        int createdby FK
        timestamp created_at
    }

    Group_Members{
        int group_id PK,FK
        int user_id
        string role
        timestamp joined_at 
    }

    Group_Messages{
        int group_message_id PK
        int group_id FK
        int user_id FK
        text message_text
        timestamp created_at
        boolean is_deleted
        int reply_to_message_id FK
    }

    Movie_logs{
        int log_id PK
        int user_id FK
        int movie_id FK
        date watch_date
        decimal rating
        text review_text 
        boolean is_rewatch 
        boolean is_private
        timestamp created_at
    }

    Custom_Lists{
        int list_id PK
        int user_id FK
        int group_id FK
        string title
        text description
        boolean is_private
        string type
        timestamp created_at
    }

    List_Items{
        int list_id PK,FK
        int movie_id FK
        timestamp added_at
    }
 

    Movie_Cache{
        int movie_id PK
        string title
        string poster_path
        int release_year
        timestamp cached_at
    }

    Users ||--o{ Groups : ""
    Users ||--o{ Group_Members : ""
    Groups ||--o{ Group_Members : ""
    Groups ||--o{ Group_Messages : ""
    Users ||--o{ Group_Messages : ""
    Group_Messages ||--o{ Group_Messages : ""
    Users ||--o{ Movie_logs : ""
    Users ||--o{ Custom_Lists : ""
    Groups ||--o{ Custom_Lists : ""
    Custom_Lists ||--o{ List_Items : ""

