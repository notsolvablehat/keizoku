CREATE TABLE "contact_message" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"topic" text NOT NULL,
	"message" text NOT NULL,
	"source" text NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contact_message_name_len" CHECK (char_length("contact_message"."name") between 1 and 100),
	CONSTRAINT "contact_message_email_len" CHECK (char_length("contact_message"."email") between 3 and 254),
	CONSTRAINT "contact_message_topic" CHECK ("contact_message"."topic" in ('Help', 'Feedback', 'Bug', 'Privacy', 'Other')),
	CONSTRAINT "contact_message_message_len" CHECK (char_length("contact_message"."message") between 5 and 4000),
	CONSTRAINT "contact_message_source" CHECK ("contact_message"."source" in ('website', 'app'))
);
--> statement-breakpoint
CREATE TABLE "rate_limit" (
	"id" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"count" integer NOT NULL,
	"last_request" bigint NOT NULL,
	CONSTRAINT "rate_limit_key_unique" UNIQUE("key")
);
--> statement-breakpoint
ALTER TABLE "contact_message" ADD CONSTRAINT "contact_message_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "contact_message_created_idx" ON "contact_message" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "contact_message_email_created_idx" ON "contact_message" USING btree ("email","created_at");--> statement-breakpoint
-- The unique (id, user_id) pairs must exist before the keys that point at them.
ALTER TABLE "habit" ADD CONSTRAINT "habit_id_user_uq" UNIQUE("id","user_id");--> statement-breakpoint
ALTER TABLE "quota" ADD CONSTRAINT "quota_id_user_uq" UNIQUE("id","user_id");--> statement-breakpoint
ALTER TABLE "check_in" ADD CONSTRAINT "check_in_habit_owner_fk" FOREIGN KEY ("habit_id","user_id") REFERENCES "public"."habit"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "focus_session" ADD CONSTRAINT "focus_habit_owner_fk" FOREIGN KEY ("habit_id","user_id") REFERENCES "public"."habit"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quota_borrow" ADD CONSTRAINT "borrow_quota_owner_fk" FOREIGN KEY ("quota_id","user_id") REFERENCES "public"."quota"("id","user_id") ON DELETE cascade ON UPDATE no action;
