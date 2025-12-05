import { PostgresStore, PgVector } from "@mastra/pg";

export const storage = new PostgresStore({
  connectionString: process.env.DATABASE_URL!,
});

export const vectorStore = new PgVector({
  connectionString: process.env.DATABASE_URL!,
});

