ALTER TABLE "land_blocks" ADD COLUMN "pricing_mode" text DEFAULT 'per_block' NOT NULL;--> statement-breakpoint
ALTER TABLE "land_blocks" ADD COLUMN "sale_mode" text DEFAULT 'allow_portions' NOT NULL;