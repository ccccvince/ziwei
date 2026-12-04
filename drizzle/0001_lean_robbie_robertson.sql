CREATE TABLE `ai_settings` (
	`id` text PRIMARY KEY NOT NULL,
	`base_url` text NOT NULL,
	`model` text NOT NULL,
	`encrypted_api_key` text,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `anonymous_users` (
	`id` text PRIMARY KEY NOT NULL,
	`first_seen_at` integer NOT NULL,
	`last_seen_at` integer NOT NULL,
	`visit_count` integer DEFAULT 0 NOT NULL,
	`ai_question_count` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `saved_charts` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`label` text NOT NULL,
	`gender` text NOT NULL,
	`calendar` text NOT NULL,
	`payload` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `usage_events` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`event_type` text NOT NULL,
	`category` text,
	`success` integer,
	`created_at` integer NOT NULL
);
