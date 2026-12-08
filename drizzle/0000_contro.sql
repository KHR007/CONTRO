CREATE TABLE users (id INTEGER PRIMARY KEY, login TEXT UNIQUE NOT NULL, nick TEXT UNIQUE NOT NULL, salt TEXT, hash TEXT, bio TEXT NOT NULL DEFAULT '');
--> statement-breakpoint
CREATE TABLE sessions (token TEXT PRIMARY KEY, uid INTEGER NOT NULL REFERENCES users(id), expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE posts (id INTEGER PRIMARY KEY, uid INTEGER REFERENCES users(id), title TEXT NOT NULL, body TEXT NOT NULL, cat TEXT NOT NULL, kind TEXT NOT NULL, choices TEXT NOT NULL, created TEXT DEFAULT CURRENT_TIMESTAMP);
--> statement-breakpoint
CREATE TABLE ballots (pid INTEGER REFERENCES posts(id) ON DELETE CASCADE, uid INTEGER REFERENCES users(id), choice INTEGER NOT NULL, public INTEGER NOT NULL, PRIMARY KEY(pid,uid));
--> statement-breakpoint
CREATE TABLE history (id INTEGER PRIMARY KEY, pid INTEGER REFERENCES posts(id) ON DELETE CASCADE, uid INTEGER REFERENCES users(id), choice INTEGER, created TEXT DEFAULT CURRENT_TIMESTAMP);
--> statement-breakpoint
CREATE TABLE reactions (pid INTEGER REFERENCES posts(id) ON DELETE CASCADE, uid INTEGER REFERENCES users(id), val INTEGER, PRIMARY KEY(pid,uid));
--> statement-breakpoint
CREATE TABLE comments (id INTEGER PRIMARY KEY, pid INTEGER REFERENCES posts(id) ON DELETE CASCADE, uid INTEGER REFERENCES users(id), parent INTEGER REFERENCES comments(id) ON DELETE CASCADE, body TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP);
--> statement-breakpoint
CREATE TABLE rankings (pid INTEGER REFERENCES posts(id) ON DELETE CASCADE, uid INTEGER REFERENCES users(id), ranks TEXT NOT NULL, PRIMARY KEY(pid,uid));
--> statement-breakpoint
CREATE INDEX comment_post ON comments(pid);
--> statement-breakpoint
CREATE INDEX history_post ON history(pid);