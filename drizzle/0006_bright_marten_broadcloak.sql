CREATE TABLE `ai_routing` (
	`id` text PRIMARY KEY NOT NULL,
	`active_slot` text DEFAULT 'primary' NOT NULL,
	`auto_failover` integer DEFAULT 1 NOT NULL,
	`updated_at` integer NOT NULL
);
