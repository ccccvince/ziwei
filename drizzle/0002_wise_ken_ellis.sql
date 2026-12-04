CREATE INDEX `anonymous_users_last_seen_idx` ON `anonymous_users` (`last_seen_at`);--> statement-breakpoint
CREATE INDEX `saved_charts_user_updated_idx` ON `saved_charts` (`user_id`,`updated_at`);--> statement-breakpoint
CREATE INDEX `usage_events_created_idx` ON `usage_events` (`created_at`);--> statement-breakpoint
CREATE INDEX `usage_events_type_created_idx` ON `usage_events` (`event_type`,`created_at`);--> statement-breakpoint
CREATE INDEX `usage_events_user_idx` ON `usage_events` (`user_id`);