CREATE TABLE `announcements` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text DEFAULT '网站公告' NOT NULL,
	`content` text DEFAULT '' NOT NULL,
	`enabled` integer DEFAULT 0 NOT NULL,
	`updated_at` integer NOT NULL
);
