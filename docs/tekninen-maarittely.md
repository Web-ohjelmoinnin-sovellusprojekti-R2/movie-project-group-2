# Tekninen määrittely

## 1. Järjestelmän yleiskuvaus ja arkittehtuuri

### Teknologiapino
* **Frontend:** React, Vite, CSS (`Azure Static Web Apps`)
* **Backend:** Node.js, Express REST API
* **Tietokanta:** PostgreSQL (`Azure Database for PostgreSQL Flexible Server`)
* **Ulkoiset rajapinnat:** The Movie Database (TMDB)
* **Kehitysympäristö:** Docker
* **CI/CD:** GitHub Actions

### Arkkitehtuurikaavio

```mermaid
flowchart LR
    User([Käyttäjä]) --> FE["Frontend<br/>React"]
    FE -->|REST API / JSON| BE[Backend<br/>Node.js & Express]
    BE -->|SQL| DB[(PostgreSQL)]
    BE -->|HTTPS| TMDB[TMDB API]
```

## 2. Käyttöliittymän reitit

- **Julkiset reitit:**
  - `/` – Etusivu 
  - `/films` – Elokuvat
  - `/login` – Kirjautumissivu
  - `/register` – Rekisteröitymissivu
- **Suojatut reitit:**
  - `/lists` – Käyttäjän omat elokuvalistat
  - `/groups` – Käyttäjäryhmät

## 3. ER Diagram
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
    
    Revoked_Tokens{
        string jti PK
        timestamptz expires_at
    }

    Users ||--o{ Group_Members : ""
    Groups ||--o{ Group_Members : ""
    Groups ||--o{ Group_Messages : ""
    Users ||--o{ Group_Messages : ""
    Users ||--o{ Movie_logs : ""
    Users ||--o{ Custom_Lists : ""
    Groups ||--o{ Custom_Lists : ""
    Custom_Lists ||--o{ List_Items : ""
```