ALTER TABLE users ADD COLUMN guest_key TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX users_guest_key ON users(guest_key);
--> statement-breakpoint
ALTER TABLE users ADD COLUMN nick_key TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX users_nick_key ON users(nick_key);
--> statement-breakpoint
ALTER TABLE users ADD COLUMN details TEXT NOT NULL DEFAULT '{}';
--> statement-breakpoint
ALTER TABLE users ADD COLUMN photo TEXT NOT NULL DEFAULT '';
