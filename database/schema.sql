CREATE TABLE IF NOT EXISTS Users (
    user_id SERIAL PRIMARY KEY,
    nickname VARCHAR(50) NOT NULL,
    avatar_url VARCHAR(255),
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS Groups (
    group_id SERIAL PRIMARY KEY,
    group_name VARCHAR(100) NOT NULL,
    is_private BOOLEAN DEFAULT FALSE,
    max_members INTEGER,
    createdby INT REFERENCES Users(user_id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS Group_Members (
    group_id INT REFERENCES Groups(group_id) ON DELETE CASCADE,
    user_id INT REFERENCES Users(user_id) ON DELETE CASCADE,
    role VARCHAR(20) CHECK (role IN ('admin', 'member')) DEFAULT 'member',
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS Group_Messages (
    group_message_id SERIAL PRIMARY KEY,
    group_id INT REFERENCES Groups(group_id) ON DELETE CASCADE,
    user_id INT REFERENCES Users(user_id) ON DELETE CASCADE,
    message_text TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_deleted BOOLEAN DEFAULT FALSE,
    reply_to_message_id INT REFERENCES Group_Messages(group_message_id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS Movie_logs (
    log_id SERIAL PRIMARY KEY,
    user_id INT REFERENCES Users(user_id) ON DELETE CASCADE,
    movie_id INT NOT NULL,
    watch_date DATE,
    rating NUMERIC(2,1) CHECK (rating >= 0.5 AND rating <= 5),
    review_text TEXT,
    is_rewatch BOOLEAN DEFAULT FALSE,
    is_private BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS Custom_Lists (
    list_id SERIAL PRIMARY KEY,
    user_id INT REFERENCES Users(user_id) ON DELETE CASCADE,
    group_id INT REFERENCES Groups(group_id) ON DELETE SET NULL,
    title VARCHAR(150) NOT NULL,
    description TEXT,
    is_private BOOLEAN DEFAULT FALSE,
    type VARCHAR(50) CHECK (type IN ('wishlist', 'custom', 'group_list')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS List_Items (
    list_id INT REFERENCES Custom_Lists(list_id) ON DELETE CASCADE,
    movie_id INT NOT NULL,
    added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (list_id, movie_id)
);

CREATE TABLE IF NOT EXISTS Movie_Cache (
    movie_id INT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    poster_path VARCHAR(255),
    release_year INTEGER,
    cached_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
