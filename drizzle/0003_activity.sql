ALTER TABLE comments ADD COLUMN deleted INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TABLE activity_log(id INTEGER PRIMARY KEY,uid INTEGER NOT NULL,post INTEGER,title TEXT,action TEXT NOT NULL,created TEXT DEFAULT CURRENT_TIMESTAMP);
--> statement-breakpoint
CREATE INDEX activity_owner ON activity_log(uid,created,id);
--> statement-breakpoint
INSERT INTO activity_log(uid,post,title,action,created) SELECT uid,id,title,CASE WHEN kind='tier' THEN '티어리스트 작성' ELSE '게시글 작성' END,created FROM posts WHERE uid IS NOT NULL;
--> statement-breakpoint
INSERT INTO activity_log(uid,post,title,action,created) SELECT c.uid,p.id,p.title,'댓글 작성',c.created FROM comments c JOIN posts p ON p.id=c.pid;
--> statement-breakpoint
INSERT INTO activity_log(uid,post,title,action,created) SELECT h.uid,p.id,p.title,CASE WHEN h.choice IS NULL THEN '투표 취소' ELSE '투표' END,h.created FROM history h JOIN posts p ON p.id=h.pid;
--> statement-breakpoint
INSERT INTO activity_log(uid,post,title,action) SELECT r.uid,p.id,p.title,CASE WHEN r.val=1 THEN '추천' ELSE '비추천' END FROM reactions r JOIN posts p ON p.id=r.pid WHERE r.val<>0;
--> statement-breakpoint
INSERT INTO activity_log(uid,post,title,action) SELECT r.uid,p.id,p.title,'티어리스트 참여' FROM rankings r JOIN posts p ON p.id=r.pid;
--> statement-breakpoint
CREATE TRIGGER log_post AFTER INSERT ON posts WHEN NEW.uid IS NOT NULL BEGIN INSERT INTO activity_log(uid,post,title,action) VALUES(NEW.uid,NEW.id,NEW.title,CASE WHEN NEW.kind='tier' THEN '티어리스트 작성' ELSE '게시글 작성' END); END;
--> statement-breakpoint
CREATE TRIGGER log_comment AFTER INSERT ON comments BEGIN INSERT INTO activity_log(uid,post,title,action) SELECT NEW.uid,id,title,'댓글 작성' FROM posts WHERE id=NEW.pid; END;
--> statement-breakpoint
CREATE TRIGGER log_comment_edit AFTER UPDATE OF body ON comments BEGIN INSERT INTO activity_log(uid,post,title,action) SELECT NEW.uid,id,title,CASE WHEN NEW.deleted=1 THEN '댓글 삭제' ELSE '댓글 수정' END FROM posts WHERE id=NEW.pid; END;
--> statement-breakpoint
CREATE TRIGGER log_vote AFTER INSERT ON history BEGIN INSERT INTO activity_log(uid,post,title,action) SELECT NEW.uid,id,title,CASE WHEN NEW.choice IS NULL THEN '투표 취소' ELSE '투표' END FROM posts WHERE id=NEW.pid; END;
--> statement-breakpoint
CREATE TRIGGER log_react_insert AFTER INSERT ON reactions WHEN NEW.val<>0 BEGIN INSERT INTO activity_log(uid,post,title,action) SELECT NEW.uid,id,title,CASE WHEN NEW.val=1 THEN '추천' ELSE '비추천' END FROM posts WHERE id=NEW.pid; END;
--> statement-breakpoint
CREATE TRIGGER log_react_update AFTER UPDATE OF val ON reactions WHEN NEW.val<>OLD.val BEGIN INSERT INTO activity_log(uid,post,title,action) SELECT NEW.uid,id,title,CASE NEW.val WHEN 1 THEN '추천' WHEN -1 THEN '비추천' ELSE '추천 취소' END FROM posts WHERE id=NEW.pid; END;
--> statement-breakpoint
CREATE TRIGGER log_comment_react_insert AFTER INSERT ON comment_reactions WHEN NEW.val<>0 BEGIN INSERT INTO activity_log(uid,post,title,action) SELECT NEW.uid,p.id,p.title,CASE NEW.val WHEN 1 THEN '댓글 추천' ELSE '댓글 비추천' END FROM comments c JOIN posts p ON p.id=c.pid WHERE c.id=NEW.cid; END;
--> statement-breakpoint
CREATE TRIGGER log_comment_react_update AFTER UPDATE OF val ON comment_reactions WHEN NEW.val<>OLD.val BEGIN INSERT INTO activity_log(uid,post,title,action) SELECT NEW.uid,p.id,p.title,CASE NEW.val WHEN 1 THEN '댓글 추천' WHEN -1 THEN '댓글 비추천' ELSE '댓글 반응 취소' END FROM comments c JOIN posts p ON p.id=c.pid WHERE c.id=NEW.cid; END;
--> statement-breakpoint
CREATE TRIGGER log_rank_insert AFTER INSERT ON rankings BEGIN INSERT INTO activity_log(uid,post,title,action) SELECT NEW.uid,id,title,'티어리스트 참여' FROM posts WHERE id=NEW.pid; END;
--> statement-breakpoint
CREATE TRIGGER log_rank_update AFTER UPDATE ON rankings BEGIN INSERT INTO activity_log(uid,post,title,action) SELECT NEW.uid,id,title,'티어리스트 수정' FROM posts WHERE id=NEW.pid; END;
--> statement-breakpoint
CREATE TRIGGER log_rank_delete AFTER DELETE ON rankings BEGIN INSERT INTO activity_log(uid,post,title,action) SELECT OLD.uid,id,title,'티어리스트 참여 삭제' FROM posts WHERE id=OLD.pid; END;
--> statement-breakpoint
CREATE TRIGGER log_post_edit AFTER UPDATE OF title,body,cat,cats,kind,choices,content ON posts WHEN NEW.uid IS NOT NULL BEGIN INSERT INTO activity_log(uid,post,title,action) VALUES(NEW.uid,NEW.id,NEW.title,CASE WHEN NEW.kind='tier' THEN '티어리스트 수정' ELSE '게시글 수정' END); END;
--> statement-breakpoint
CREATE TRIGGER log_post_delete BEFORE DELETE ON posts WHEN OLD.uid IS NOT NULL BEGIN INSERT INTO activity_log(uid,post,title,action) VALUES(OLD.uid,OLD.id,OLD.title,CASE WHEN OLD.kind='tier' THEN '티어리스트 삭제' ELSE '게시글 삭제' END); END;
