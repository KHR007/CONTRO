CREATE TABLE IF NOT EXISTS rate_limits (bucket TEXT NOT NULL, scope TEXT NOT NULL, window INTEGER NOT NULL, count INTEGER NOT NULL, PRIMARY KEY(bucket,scope,window));
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS rate_limits_window ON rate_limits(window);
