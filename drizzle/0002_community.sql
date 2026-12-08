ALTER TABLE posts ADD COLUMN cats TEXT;
--> statement-breakpoint
ALTER TABLE posts ADD COLUMN interests TEXT NOT NULL DEFAULT '[]';
--> statement-breakpoint
ALTER TABLE posts ADD COLUMN content TEXT NOT NULL DEFAULT '{}';
--> statement-breakpoint
ALTER TABLE posts ADD COLUMN views INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE posts ADD COLUMN draft_key TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX posts_draft ON posts(uid,draft_key);
--> statement-breakpoint
CREATE TABLE drafts (id TEXT PRIMARY KEY, uid INTEGER NOT NULL REFERENCES users(id), kind TEXT NOT NULL, title TEXT NOT NULL, payload TEXT NOT NULL, updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
--> statement-breakpoint
CREATE INDEX drafts_owner ON drafts(uid,updated);
--> statement-breakpoint
CREATE TRIGGER publish_draft AFTER INSERT ON posts WHEN NEW.draft_key IS NOT NULL BEGIN DELETE FROM drafts WHERE id=NEW.draft_key AND uid=NEW.uid; END;
--> statement-breakpoint
CREATE TRIGGER publish_edit AFTER UPDATE OF draft_key ON posts WHEN NEW.draft_key IS NOT NULL BEGIN DELETE FROM drafts WHERE id=NEW.draft_key AND uid=NEW.uid; END;
--> statement-breakpoint
CREATE TABLE comment_reactions (cid INTEGER NOT NULL REFERENCES comments(id) ON DELETE CASCADE, uid INTEGER NOT NULL REFERENCES users(id), val INTEGER NOT NULL, PRIMARY KEY(cid,uid));
