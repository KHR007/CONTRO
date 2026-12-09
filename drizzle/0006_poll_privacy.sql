ALTER TABLE activity_log ADD COLUMN comment_id INTEGER;
--> statement-breakpoint
DROP TRIGGER log_comment;
--> statement-breakpoint
DROP TRIGGER log_comment_edit;
--> statement-breakpoint
DROP TRIGGER log_comment_react_insert;
--> statement-breakpoint
DROP TRIGGER log_comment_react_update;
--> statement-breakpoint
UPDATE activity_log SET comment_id=(SELECT c.id FROM comments c WHERE c.pid=activity_log.post AND c.uid=activity_log.uid AND c.created=activity_log.created LIMIT 1) WHERE action='댓글 작성' AND (SELECT COUNT(*) FROM comments c WHERE c.pid=activity_log.post AND c.uid=activity_log.uid AND c.created=activity_log.created)=1;
--> statement-breakpoint
DELETE FROM activity_log WHERE comment_id IN (SELECT id FROM comments WHERE deleted=1);
--> statement-breakpoint
DELETE FROM comment_reactions WHERE cid IN (SELECT id FROM comments WHERE deleted=1);
--> statement-breakpoint
UPDATE comments SET uid=NULL,created=NULL,body='삭제된 댓글입니다.' WHERE deleted=1;
--> statement-breakpoint
CREATE TRIGGER log_comment AFTER INSERT ON comments BEGIN INSERT INTO activity_log(uid,post,title,action,comment_id) SELECT NEW.uid,id,title,'댓글 작성',NEW.id FROM posts WHERE id=NEW.pid; END;
--> statement-breakpoint
CREATE TRIGGER log_comment_edit AFTER UPDATE OF body ON comments WHEN NEW.deleted=0 BEGIN INSERT INTO activity_log(uid,post,title,action,comment_id) SELECT NEW.uid,id,title,'댓글 수정',NEW.id FROM posts WHERE id=NEW.pid; END;
--> statement-breakpoint
CREATE TRIGGER log_comment_react_insert AFTER INSERT ON comment_reactions WHEN NEW.val<>0 BEGIN INSERT INTO activity_log(uid,post,title,action,comment_id) SELECT NEW.uid,p.id,p.title,CASE NEW.val WHEN 1 THEN '댓글 추천' ELSE '댓글 비추천' END,NEW.cid FROM comments c JOIN posts p ON p.id=c.pid WHERE c.id=NEW.cid; END;
--> statement-breakpoint
CREATE TRIGGER log_comment_react_update AFTER UPDATE OF val ON comment_reactions WHEN NEW.val<>OLD.val BEGIN INSERT INTO activity_log(uid,post,title,action,comment_id) SELECT NEW.uid,p.id,p.title,CASE NEW.val WHEN 1 THEN '댓글 추천' WHEN -1 THEN '댓글 비추천' ELSE '댓글 반응 취소' END,NEW.cid FROM comments c JOIN posts p ON p.id=c.pid WHERE c.id=NEW.cid; END;
