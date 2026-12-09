ALTER TABLE ballots ADD COLUMN selections TEXT;
--> statement-breakpoint
CREATE TABLE world_results (pid INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,uid INTEGER NOT NULL REFERENCES users(id),winner INTEGER NOT NULL,updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(pid,uid));
--> statement-breakpoint
CREATE TRIGGER log_world_insert AFTER INSERT ON world_results BEGIN INSERT INTO activity_log(uid,post,title,action) SELECT NEW.uid,id,title,'이상형 월드컵 참여' FROM posts WHERE id=NEW.pid; END;
--> statement-breakpoint
CREATE TRIGGER log_world_update AFTER UPDATE ON world_results BEGIN INSERT INTO activity_log(uid,post,title,action) SELECT NEW.uid,id,title,'이상형 월드컵 참여' FROM posts WHERE id=NEW.pid; END;
