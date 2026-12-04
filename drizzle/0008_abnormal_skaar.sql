CREATE TABLE `email_verification_codes` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`code_hash` text NOT NULL,
	`purpose` text DEFAULT 'register' NOT NULL,
	`expires_at` integer NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`used_at` integer,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `email_verification_codes_email_created_idx` ON `email_verification_codes` (`email`,`created_at`);--> statement-breakpoint
CREATE INDEX `email_verification_codes_expires_idx` ON `email_verification_codes` (`expires_at`);--> statement-breakpoint
CREATE TABLE `registration_settings` (
	`id` text PRIMARY KEY NOT NULL,
	`invite_required` integer DEFAULT 1 NOT NULL,
	`email_verification_enabled` integer DEFAULT 1 NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
INSERT INTO `registration_settings` (`id`, `invite_required`, `email_verification_enabled`, `updated_at`) VALUES ('default', 1, 1, 0);--> statement-breakpoint
ALTER TABLE `users` ADD `email` text;--> statement-breakpoint
ALTER TABLE `users` ADD `email_normalized` text;--> statement-breakpoint
ALTER TABLE `users` ADD `email_verified_at` integer;--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_normalized_uidx` ON `users` (`email_normalized`);--> statement-breakpoint
PRAGMA optimize;
