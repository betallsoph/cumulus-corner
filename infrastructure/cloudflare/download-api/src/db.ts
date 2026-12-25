import pg from "pg";

// File sizes are bigint in the database and always far below 2^53.
pg.types.setTypeParser(pg.types.builtins.INT8, Number);

export type Queryable = Pick<pg.ClientBase, "query">;

/** One database connection per request, opened on the first query: Hyperdrive keeps the real ones ready. */
export class Db {
  readonly #url: string;
  #client: Promise<pg.Client> | null = null;

  constructor(url: string) {
    this.#url = url;
  }

  #connect(): Promise<pg.Client> {
    this.#client ??= (async () => {
      const client = new pg.Client({ connectionString: this.#url, connectionTimeoutMillis: 5_000 });
      // A lost connection also fails the query that waits for it; without this it would be an uncaught error too.
      client.on("error", () => {});
      await client.connect();
      return client;
    })();
    return this.#client;
  }

  async rows<T extends pg.QueryResultRow>(text: string, values: unknown[] = []): Promise<T[]> {
    return (await (await this.#connect()).query<T>(text, values)).rows;
  }

  /** One write: either all of it happens or nothing changes. */
  async tx<T>(work: (tx: Queryable) => Promise<T>): Promise<T> {
    const client = await this.#connect();
    await client.query("BEGIN");
    try {
      const result = await work(client);
      await client.query("COMMIT");
      return result;
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      throw err;
    }
  }

  async close(): Promise<void> {
    const client = await this.#client?.catch(() => null);
    await client?.end();
  }
}
