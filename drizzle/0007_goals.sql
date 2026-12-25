CREATE TABLE "goal" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"started_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"outcome" text,
	"closed_on" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "goal_id_user_uq" UNIQUE("id","user_id"),
	CONSTRAINT "goal_name_len" CHECK (char_length("goal"."name") between 1 and 60),
	CONSTRAINT "goal_dates" CHECK ("goal"."ends_on" >= "goal"."started_on"),
	CONSTRAINT "goal_outcome" CHECK ("goal"."outcome" is null or "goal"."outcome" in ('reached', 'dropped')),
	CONSTRAINT "goal_closed" CHECK (("goal"."outcome" is null) = ("goal"."closed_on" is null))
);
--> statement-breakpoint
ALTER TABLE "habit" ADD COLUMN "goal_id" uuid;--> statement-breakpoint
ALTER TABLE "goal" ADD CONSTRAINT "goal_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "goal_user_idx" ON "goal" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "habit" ADD CONSTRAINT "habit_goal_owner_fk" FOREIGN KEY ("goal_id","user_id") REFERENCES "public"."goal"("id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "habit_goal_idx" ON "habit" USING btree ("goal_id");