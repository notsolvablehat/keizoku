CREATE TABLE "quota_usage" (
	"quota_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"date" date NOT NULL,
	"minutes" smallint NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "quota_usage_pk" PRIMARY KEY("quota_id","date"),
	CONSTRAINT "usage_minutes_range" CHECK ("quota_usage"."minutes" between 0 and 1440)
);
--> statement-breakpoint
ALTER TABLE "quota" ADD COLUMN "package" text;--> statement-breakpoint
ALTER TABLE "quota_usage" ADD CONSTRAINT "quota_usage_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quota_usage" ADD CONSTRAINT "usage_quota_owner_fk" FOREIGN KEY ("quota_id","user_id") REFERENCES "public"."quota"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "quota_usage_user_date_idx" ON "quota_usage" USING btree ("user_id","date");--> statement-breakpoint
CREATE UNIQUE INDEX "quota_user_package_uq" ON "quota" USING btree ("user_id","package") WHERE "quota"."package" is not null;--> statement-breakpoint
ALTER TABLE "quota" ADD CONSTRAINT "quota_package_fmt" CHECK ("quota"."package" is null or "quota"."package" ~ '^[A-Za-z][A-Za-z0-9_]*([.][A-Za-z0-9_]+)+$');