ALTER TABLE `items` ADD `pending_details` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `items` ADD `recognition_status` text DEFAULT 'not_requested' NOT NULL;--> statement-breakpoint
ALTER TABLE `items` ADD `recognition_confidence` real;--> statement-breakpoint
ALTER TABLE `items` ADD `duplicate_review_status` text DEFAULT 'not_required' NOT NULL;--> statement-breakpoint
CREATE INDEX `idx_items_pending_details` ON `items` (`pending_details`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_items_duplicate_review_status` ON `items` (`duplicate_review_status`,`created_at`);