CREATE TABLE IF NOT EXISTS reports (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 post_id INTEGER NOT NULL,
 comment_id INTEGER,
 reporter_id INTEGER NOT NULL,
 reason TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT '접수',
 created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 reviewed TEXT,
 notes TEXT
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS reports_status_created ON reports(status,created);
