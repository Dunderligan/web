ALTER TABLE "roster" ADD COLUMN "color" text;--> statement-breakpoint
ALTER TABLE "roster" ADD CONSTRAINT "roster_color_format" CHECK ("color" is null or "color" ~ '^#[0-9a-f]{6}$');