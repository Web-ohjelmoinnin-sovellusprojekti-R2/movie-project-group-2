# Tekninen määrittely 

 

## 1. Järjestelmän yleiskuvaus ja arkkitehtuuri 

 

### Teknologiapino 

* **Frontend:** React, Vite, CSS (`Azure Static Web Apps`), Bootstrap 

* **Backend:** Node.js, Express REST API, Axios, Socket.io, Azure App Service, Azure Email Communication Service

* **Tietokanta:** PostgreSQL (`Azure Database for PostgreSQL Flexible Server`) 

* **Ulkoiset rajapinnat:** The Movie Database (TMDB), Google Gemini API 

* **Kehitysympäristö:** Docker 

* **CI/CD:** GitHub Actions 

* **Kielituki:** i18next, react-i18next(Suomi, Englanti) 

* **Tietoturva:** Zod, Helmet, JWT, Argon2, cookie-parser, express-rate-limit 

* **Testaus:** node:test, node:assert/strict, PGlite

 

 

### Arkkitehtuurikaavio 

 

```mermaid 

flowchart LR 

    User([Käyttäjä]) --> FE["Frontend<br/>React"] 

    FE -->|REST API / JSON| BE[Backend<br/>Node.js & Express] 

    FE <-->|Socket.IO / WebSocket| BE

    BE -->|SQL| DB[(PostgreSQL)] 

    BE -->|HTTPS| TMDB[TMDB API]          

    BE -->|HTTPS| Gemini[Google Gemini API]			 

``` 

 

## 2. Käyttöliittymän reitit 

 

- **Julkiset reitit:** 

  - `/` – Etusivu  

  - `/films` – Elokuvat 

  - `/login` – Kirjautumissivu 

  - `/register` – Rekisteröitymissivu 

  - `/movieOwnPage/:id` – Elokuvan oma sivu 

  - `/movieOwnPage/:id/cast` – Elokuvan näyttelijät ja työryhmä 

  - `/personOwnPage/:id` – Näyttelijän oma sivu 

  - `/personOwnPage/:id/movies` – Näyttelijän omat elokuvan roolit 

  - `/lists` – Elokuvan listat 

  - `/lists/:id` – Elokuvalistan tiedot, julkiset kaikille, yksityiset vain omistajalle 

  - `/TwoFA` – Sähköposti varmennus 

  - `/resetPassword` – Unohtuneen salasanan vaihto


 

- **Suojatut reitit:** 

  - `/lists/new` – Uuden elokuvalistan luonti 

  - `/lists/:id/edit` – Elokuvalistan muokkaus 

  - `/groups` – Omat ryhmät, ryhmän luonti ja ryhmähaku

  - `/groups/:id` – Ryhmän tiedot, jäsenet, chat ja yhteiset elokuvalistat

  - `/groups/:groupId/lists/new` – Uuden ryhmälistan luonti

  - `/groups/:groupId/lists/:id` – Ryhmälistan tiedot

  - `/groups/:groupId/lists/:id/edit` – Ryhmälistan muokkaus

  - `/profile` – Profiili 

  - `/reviews` – Arvostelun tekeminen 

  - `/reviews/:id` – Arvostelun tekeminen tietystä elokuvasta 

  - `/reviewsButton` – Arvosteltavan elokuvan haku työkalu 

 

 

 

 

## 3. ER Diagram 

```mermaid 
erDiagram 
    Users{ 
        int user_id PK 
        string nickname  
        string avatar_url 
        string email UK  
        boolean is_verified 
        string password_hash 
        timestamp created_at  
    }    
    Groups{ 
        int group_id PK 
        string group_name 
        string description
        boolean is_private 
        int max_members 
        int createdby FK 
        timestamp created_at 
    } 
    Group_Members{ 
        int group_id PK,FK 
        int user_id PK,FK 
        string role 
        timestamp joined_at  
    } 
    Group_Join_Requests {
        int group_id PK,FK
        int user_id PK,FK
        timestamp requested_at
    }
    Group_Messages{ 
        int group_message_id PK 
        int group_id FK 
        int user_id FK 
        text message_text 
        timestamp created_at 
        boolean is_deleted 
        boolean is_system
        int reply_to_message_id FK 
    } 
    Movie_logs{ 
        int log_id PK 
        int user_id FK 
        int movie_id 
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
        int movie_id 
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
    Users ||--o{ Group_Join_Requests : lähettää
    Groups ||--o{ Group_Join_Requests : vastaanottaa
    Groups ||--o{ Group_Messages : "" 
    Users |o..o{ Group_Messages : ""
    Users ||--o{ Movie_logs : "" 
    Users ||--o{ Custom_Lists : "" 
    Groups |o..o{ Custom_Lists : ""
    Custom_Lists ||--o{ List_Items : "" 
``` 

 

## 4. Tietoturva 

* **Tunnistautuminen:** Salasanat Argon2; istunto HttpOnly, Secure, SameSite. JWT HS256, 30 min. Uloskirjautuessa revoked_tokens. 

* **Ryhmäkohtaiset oikeudet** – Palvelin tarkistaa jäsenyyden suojatuilla ryhmä- ja chatreiteillä sekä ylläpitäjän roolin hallintatoiminnoissa. Socket.IO-yhteys katkeaa ryhmästä poistuttaessa tai poistettaessa, uloskirjautuessa ja istunnon vanhentuessa.

* **Validointi ja SQL:** Kaikki syötteet Zod-kirjastolla ja SQL-kyselyt ovat parametrisoituja ($1, $2). 

* **Suojausotsakkeet ja rajat:** Helmet, CSP, HSTS, X-Content-Type-Options, Cache-Control: no-store. Rajattu CORS ja express-rate-limit. 

* **Tietokanta:** Sovellus käyttää vähimpien oikeuksien käyttäjää (movie_app) pääkäyttäjän sijaan. Azuren automaattiset varmuuskopiot ovat käytössä. 

* **Salaisuudet:** Avaimet ja salasanat pidetään vain .env-tiedostossa ja Azuren ympäristömuuttujissa. Gitissä .env.example 

 

 

## 5. REST API-rajapinta 

 

| Metodi | Polku | Kuvaus | Vaatii kirjautumisen | 
| --- | --- | --- | --- | 
| `GET` | `/api/health` | Palvelimen ja tietokannan tilan tarkistus | Ei | 
| `POST` | `/api/auth/register` | Uuden käyttäjän rekisteröinti | Ei | 
| `POST` | `/api/auth/login` | Sisäänkirjautuminen ja istuntoevästeen luonti | Ei | 
| `POST` | `/api/auth/logout` | Uloskirjautuminen ja tokenin mitätöinti | Ei | 
| `GET` / `PATCH` | `/api/auth/me` | Oman profiilin haku ja päivitys | Kyllä | 
| `GET` | `/api/movies/popular` | Suosituimmat elokuvat (TMDB) | Ei | 
| `GET` | `/api/movies/:id` | Elokuvan tarkemmat tiedot ja näyttelijät (TMDB) | Ei | 
| `GET` | `/api/people/:id` | Näyttelijän/ohjaajan tiedot ja filmografia (TMDB) | Ei | 
| `GET` | `/api/search` | Elokuvahaku hakusanalla (TMDB) | Ei | 
| `GET` | `/api/discover/movie` | Elokuvien suodatus genren, vuoden ja järjestyksen mukaan | Ei | 
| `GET` | `/api/reviews/recent` | Viimeisimmät julkiset arvostelut | Ei | 
| `GET` | `/api/:id/reviews` | Elokuvan arvostelut | Ei |
| `POST` | `/api/review` | Uuden arvostelun lisääminen | Kyllä | 
| `GET` | `/api/lists/recent` | Viimeisimmät julkiset listat | Ei | 
| `GET` / `POST` | `/api/lists` | Omat ja julkiset listat / uuden listan luonti | Kyllä | 
| `GET` / `PUT` / `DELETE` | `/api/lists/:id` | Listan katselu, muokkaus ja poisto | Kyllä | 
| `GET` / `POST` | `/api/watchlist` | Katselulistan haku ja elokuvan lisäys | Kyllä |
| `POST` | `/api/ai/assistant` | AI-elokuva-avustaja (`scene`, `mood`, `taste`) | Vain `taste` |
| `GET` / `POST` | `/api/groups` | Ryhmien haku, omat ryhmät ja uuden ryhmän luonti | Kyllä |
| `GET` / `PUT` | `/api/groups/:groupId` | Ryhmän tiedot ja asetusten muokkaus | Kyllä |
| `POST` / `PUT` / `DELETE` | `/api/groups/:groupId/join` ja `.../members/:userId` | Ryhmään liittyminen sekä jäsenten ja ylläpitäjien hallinta | Kyllä |
| `POST` / `GET` / `DELETE` | `/api/groups/:groupId/messages` | Ryhmächatin viestien haku, lähetys ja poisto | Kyllä |
| `GET` / `POST` / `PUT` / `DELETE` | `/api/groups/:groupId/lists` | Ryhmän yhteisten elokuvalistojen hallinta | Kyllä |
| `POST` | `/api/2fa` | Varmenteen luonti ja lähetys sähköpostiin | Ei |
| `POST` | `/api/2fa-verification` | Käyttäjän syöttämän varmenteen tarkistus ja käyttäjän varmentaminen | Ei |
| `POST` | `/api/reset-password` | Varmenteen luonti ja lähetys sähköpostiin | Ei |
| `POST` | `/api/reset-verification` | Käyttäjän syöttämän varmenteen tarkistus ja uuden salasanan tallentaminen | Ei |
