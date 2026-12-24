CREATE TABLE "alarm_acks" (
	"id" serial PRIMARY KEY NOT NULL,
	"alarm_id" integer NOT NULL,
	"user_id" text,
	"user_name" text NOT NULL,
	"answer" text NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "alarms" (
	"id" serial PRIMARY KEY NOT NULL,
	"place" text NOT NULL,
	"kind" text NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"lat" real,
	"lng" real,
	"user_id" text,
	"user_name" text NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	"ended_by_id" text,
	"ended_by_name" text DEFAULT '' NOT NULL,
	"end_reason" text,
	"ip" text DEFAULT '' NOT NULL,
	"device" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit" (
	"id" serial PRIMARY KEY NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"actor_id" text,
	"actor_name" text NOT NULL,
	"action" text NOT NULL,
	"target" text DEFAULT '' NOT NULL,
	"details" text DEFAULT '' NOT NULL,
	"ip" text DEFAULT '' NOT NULL,
	"device" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "report_notes" (
	"id" serial PRIMARY KEY NOT NULL,
	"report_id" integer NOT NULL,
	"user_id" text,
	"user_name" text NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"status" text,
	"created" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" serial PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"place" text DEFAULT '' NOT NULL,
	"happened" timestamp with time zone,
	"involved" text DEFAULT '' NOT NULL,
	"lat" real,
	"lng" real,
	"photo" text,
	"status" text DEFAULT 'recebida' NOT NULL,
	"user_id" text,
	"user_name" text NOT NULL,
	"ip" text DEFAULT '' NOT NULL,
	"device" text DEFAULT '' NOT NULL,
	"created" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "drivers" ADD COLUMN "status" text DEFAULT 'pendente' NOT NULL;--> statement-breakpoint
ALTER TABLE "drivers" ADD COLUMN "city" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "drivers" ADD COLUMN "car_year" integer;--> statement-breakpoint
ALTER TABLE "drivers" ADD COLUMN "car_color" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "drivers" ADD COLUMN "plate" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "drivers" ADD COLUMN "platforms" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "drivers" ADD COLUMN "periods" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "drivers" ADD COLUMN "selfie" text;--> statement-breakpoint
ALTER TABLE "drivers" ADD COLUMN "proof" text;--> statement-breakpoint
ALTER TABLE "drivers" ADD COLUMN "photos_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "drivers" ADD COLUMN "consent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "drivers" ADD COLUMN "invite_code" text;--> statement-breakpoint
ALTER TABLE "drivers" ADD COLUMN "invited_by" text;--> statement-breakpoint
ALTER TABLE "drivers" ADD COLUMN "invited_by_name" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "drivers" ADD COLUMN "review_note" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "drivers" ADD COLUMN "reviewed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "drivers" ADD COLUMN "reviewed_by_name" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "drivers" ADD COLUMN "must_change" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "media" ADD COLUMN "restricted" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "alarm_acks" ADD CONSTRAINT "alarm_acks_alarm_id_alarms_id_fk" FOREIGN KEY ("alarm_id") REFERENCES "public"."alarms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alarm_acks" ADD CONSTRAINT "alarm_acks_user_id_drivers_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."drivers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alarms" ADD CONSTRAINT "alarms_user_id_drivers_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."drivers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alarms" ADD CONSTRAINT "alarms_ended_by_id_drivers_id_fk" FOREIGN KEY ("ended_by_id") REFERENCES "public"."drivers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report_notes" ADD CONSTRAINT "report_notes_report_id_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "report_notes" ADD CONSTRAINT "report_notes_user_id_drivers_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."drivers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_user_id_drivers_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."drivers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "one_ack" ON "alarm_acks" USING btree ("alarm_id","user_id");--> statement-breakpoint
CREATE INDEX "alarm_time" ON "alarms" USING btree ("created");--> statement-breakpoint
CREATE INDEX "audit_action" ON "audit" USING btree ("action","id");--> statement-breakpoint
CREATE INDEX "report_thread" ON "report_notes" USING btree ("report_id");--> statement-breakpoint
CREATE INDEX "report_author" ON "reports" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "drivers" ADD CONSTRAINT "drivers_invite_code_unique" UNIQUE("invite_code");--> statement-breakpoint
-- Contas criadas antes desta versão continuam válidas; perfis de demonstração são retirados.
UPDATE "drivers" SET "status" = 'aprovado' WHERE "email" IS NOT NULL OR "id" = 'central';--> statement-breakpoint
DELETE FROM "drivers" WHERE ("visitor" OR "sample") AND "id" <> 'central';--> statement-breakpoint
DELETE FROM "posts" WHERE "id" = 'parque' AND "user_id" = 'central';--> statement-breakpoint
DELETE FROM "activities" WHERE "id" = 'geral-encontro' AND "user_id" = 'central';
