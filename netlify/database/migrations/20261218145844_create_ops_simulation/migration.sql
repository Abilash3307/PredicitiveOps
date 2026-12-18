CREATE TABLE "ops_simulation" (
	"id" integer PRIMARY KEY,
	"revision" integer DEFAULT 0 NOT NULL,
	"snapshot" jsonb NOT NULL
);
