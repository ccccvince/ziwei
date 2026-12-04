CREATE TABLE `feedback_messages` (
	`id` text PRIMARY KEY NOT NULL,
	`thread_id` text NOT NULL,
	`sender` text NOT NULL,
	`content` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `feedback_messages_thread_created_idx` ON `feedback_messages` (`thread_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `feedback_threads` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`subject` text NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`user_read_at` integer DEFAULT 0 NOT NULL,
	`admin_read_at` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `feedback_threads_user_updated_idx` ON `feedback_threads` (`user_id`,`updated_at`);--> statement-breakpoint
CREATE INDEX `feedback_threads_status_updated_idx` ON `feedback_threads` (`status`,`updated_at`);