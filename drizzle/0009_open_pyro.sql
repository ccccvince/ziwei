CREATE TABLE `ai_response_cache` (
	`cache_key` text PRIMARY KEY NOT NULL,
	`mode` text NOT NULL,
	`response_text` text NOT NULL,
	`model` text NOT NULL,
	`input_tokens` integer DEFAULT 0 NOT NULL,
	`output_tokens` integer DEFAULT 0 NOT NULL,
	`hit_count` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`last_hit_at` integer
);
--> statement-breakpoint
CREATE INDEX `ai_response_cache_expires_idx` ON `ai_response_cache` (`expires_at`);--> statement-breakpoint
CREATE INDEX `ai_response_cache_created_idx` ON `ai_response_cache` (`created_at`);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_registration_settings` (
	`id` text PRIMARY KEY NOT NULL,
	`invite_required` integer DEFAULT 1 NOT NULL,
	`email_verification_enabled` integer DEFAULT 1 NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
INSERT INTO `__new_registration_settings`("id", "invite_required", "email_verification_enabled", "updated_at") SELECT "id", "invite_required", "email_verification_enabled", "updated_at" FROM `registration_settings`;--> statement-breakpoint
DROP TABLE `registration_settings`;--> statement-breakpoint
ALTER TABLE `__new_registration_settings` RENAME TO `registration_settings`;--> statement-breakpoint
PRAGMA foreign_keys=ON;