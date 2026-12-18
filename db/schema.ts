import { integer, jsonb, pgTable } from 'drizzle-orm/pg-core';

export const opsSimulation = pgTable('ops_simulation', {
  id: integer().primaryKey(),
  revision: integer().notNull().default(0),
  snapshot: jsonb().notNull(),
});
