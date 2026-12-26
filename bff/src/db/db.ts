import pg from 'pg';

import { MIGRATIONS } from './migrations.js';

export type Queryable = Pick<pg.PoolClient, 'query'>;

export class Db {
  readonly pool: pg.Pool;

  constructor(connectionString: string) {
    this.pool = new pg.Pool({ connectionString, max: 10 });
    // Without a listener, a dropped idle connection would crash the process.
    this.pool.on('error', (e) => console.error('Idle database connection failed:', e.message));
  }

  async tx<T>(run: (client: pg.PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    let broken = false;
    try {
      await client.query('BEGIN');
      const result = await run(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {
        broken = true;
      });
      throw error;
    } finally {
      client.release(broken);
    }
  }

  async migrate(): Promise<void> {
    await this.tx(async (c) => {
      await c.query(`SELECT pg_advisory_xact_lock(hashtext('bff-migrate'))`);
      await c.query('CREATE TABLE IF NOT EXISTS schema_version (version integer PRIMARY KEY)');
      const { rows } = await c.query<{ v: number }>(
        'SELECT coalesce(max(version), 0) AS v FROM schema_version',
      );
      for (let v = rows[0]!.v; v < MIGRATIONS.length; v++) {
        await c.query(MIGRATIONS[v]!);
        await c.query('INSERT INTO schema_version VALUES ($1)', [v + 1]);
      }
    });
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }
}
