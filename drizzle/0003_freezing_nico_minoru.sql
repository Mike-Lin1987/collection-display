CREATE TABLE `management_login_attempts` (
	`identifier` text PRIMARY KEY NOT NULL,
	`failures` integer DEFAULT 0 NOT NULL,
	`window_started_at` integer NOT NULL,
	`blocked_until` integer DEFAULT 0 NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `items` ADD `intake_key` text;--> statement-breakpoint
CREATE UNIQUE INDEX `items_intake_key_unique` ON `items` (`intake_key`);