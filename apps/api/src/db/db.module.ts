import { Global, Inject, Logger, Module, OnApplicationShutdown } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { drizzle, NodePgDatabase } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { join } from "path";
import * as schema from "./schema";

export const DB = Symbol("DB");
export const POOL = Symbol("POOL");
export type Db = NodePgDatabase<typeof schema>;

@Global()
@Module({
  providers: [
    {
      provide: POOL,
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => new Pool({ connectionString: cfg.getOrThrow<string>("DATABASE_URL"), max: 10 }),
    },
    {
      provide: DB,
      inject: [POOL],
      useFactory: async (pool: Pool) => {
        const db = drizzle(pool, { schema });
        // apply SQL migrations on boot, so a fresh database "just works"
        await migrate(db, { migrationsFolder: join(__dirname, "..", "..", "drizzle") });
        // optional demo account for a public deployment (refreshed every few days so dates stay current)
        if (process.env.DEMO_SEED === "true") {
          const { seedDemo } = await import("../scripts/seed");
          if (await seedDemo(db, { ifStale: true })) new Logger("DbModule").log("Demo account refreshed");
        }
        return db;
      },
    },
  ],
  exports: [DB, POOL],
})
export class DbModule implements OnApplicationShutdown {
  constructor(@Inject(POOL) private readonly pool: Pool) {}
  async onApplicationShutdown() {
    await this.pool.end();
  }
}
