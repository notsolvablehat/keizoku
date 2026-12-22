ALTER TABLE "habit" ADD COLUMN "fixed" text;--> statement-breakpoint
CREATE UNIQUE INDEX "habit_user_fixed_uq" ON "habit" USING btree ("user_id","fixed") WHERE "habit"."fixed" is not null;--> statement-breakpoint
ALTER TABLE "habit" ADD CONSTRAINT "habit_fixed_kind" CHECK ("habit"."fixed" is null or "habit"."fixed" in ('wake', 'sleep'));