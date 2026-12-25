import { closeSync, existsSync, openSync } from "node:fs";
import { userInfo } from "node:os";
import path from "node:path";
import { mustRun, run, Stop, type Places } from "./places.ts";
import { databasePassword } from "./secrets.ts";
import { DATABASE, ROLE, type ShopSettings, type Tools } from "./settings.ts";

export type Counts = Record<string, number>;
const name = (text: string) => `"${text.replaceAll('"', '""')}"`;
const text = (value: string) => `'${value.replaceAll("'", "''")}'`;

/** PostgreSQL as the one who looks after it. Tests point `env` at a server of their own. */
export class Postgres {
  readonly bin: string;
  readonly #env: Record<string, string>;
  /** Name of the shop's database. */
  readonly database: string;
  readonly role: string;

  constructor(bin: string, env: Record<string, string>, database = DATABASE, role = ROLE) {
    this.bin = bin;
    this.#env = { ...env, PGCONNECT_TIMEOUT: "5", PGOPTIONS: "-c client_min_messages=warning" };
    this.database = database;
    this.role = role;
  }

  static of(places: Places, s: ShopSettings, tools: Pick<Tools, "postgresBin">): Postgres {
    return new Postgres(tools.postgresBin, { PGHOST: places.run, PGPORT: String(s.postgresPort), PGUSER: userInfo().username });
  }

  #tool = (program: string, args: string[], input = "") => mustRun(path.join(this.bin, program), args, { env: this.#env, input });

  /** Goes in through stdin, so nothing of it shows in the list of running programs. */
  sql(database: string, statement: string): string[][] {
    const out = this.#tool("psql", ["--no-psqlrc", "--quiet", "--tuples-only", "--no-align", "--field-separator=\t", "--set=ON_ERROR_STOP=1", `--dbname=${database}`, "--file=-"], statement);
    return out.split("\n").filter(Boolean).map((line) => line.split("\t"));
  }

  isUp(): boolean {
    return run(path.join(this.bin, "psql"), ["--no-psqlrc", "--quiet", "--dbname=postgres", "--command=SELECT 1"], { env: this.#env }).code === 0;
  }

  has(database: string): boolean {
    return this.sql("postgres", `SELECT 1 FROM pg_database WHERE datname = ${text(database)}`).length > 0;
  }

  /** Another number for every new data folder. Tells a database that lost everything from the one we know. */
  clusterId(): string {
    return this.sql("postgres", "SELECT system_identifier FROM pg_control_system()")[0]![0]!;
  }

  create(database: string): void {
    this.sql("postgres", `CREATE DATABASE ${name(database)} OWNER ${name(this.role)}`);
  }

  drop(database: string): void {
    this.sql("postgres", `DROP DATABASE IF EXISTS ${name(database)} WITH (FORCE)`);
  }

  rename(from: string, to: string): void {
    // PostgreSQL refuses while anyone is still connected.
    this.sql("postgres", `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = ${text(from)}`);
    this.sql("postgres", `ALTER DATABASE ${name(from)} RENAME TO ${name(to)}`);
  }

  databases(): string[] {
    return this.sql("postgres", "SELECT datname FROM pg_database WHERE NOT datistemplate ORDER BY datname").map((row) => row[0]!);
  }

  dump(file: string): void {
    // Made first with narrow rights: pg_dump itself would let everyone on this Mac read it.
    closeSync(openSync(file, "wx", 0o600));
    this.#tool("pg_dump", ["--format=custom", `--dbname=${this.database}`, `--file=${file}`]);
  }

  /** Puts a dump into an empty database. Stops at the first error. */
  load(file: string, database: string): void {
    this.#tool("pg_restore", ["--exit-on-error", "--no-owner", `--role=${this.role}`, `--dbname=${database}`, file]);
  }

  /** Rows of every table, by name. */
  counts(database: string): Counts {
    const tables = this.sql(database, "SELECT format('%I.%I', schemaname, tablename) FROM pg_tables WHERE schemaname NOT IN ('pg_catalog', 'information_schema') ORDER BY 1");
    if (tables.length === 0) return {};
    const rows = this.sql(database, tables.map(([table]) => `SELECT ${text(table!)}, count(*) FROM ${table}`).join(" UNION ALL "));
    return Object.fromEntries(rows.map(([table, count]) => [table!, Number(count)]).sort(([a], [b]) => (a! < b! ? -1 : 1)));
  }
}

/** Makes the data folder of PostgreSQL when there is none. */
export function makeCluster(places: Places, tools: Tools): boolean {
  const version = mustRun(path.join(tools.postgresBin, "postgres"), ["--version"]).trim();
  if (!/ 16\./.test(version)) throw new Stop(`Cần PostgreSQL 16, máy đang có: ${version}`);
  if (existsSync(path.join(places.data("postgres"), "PG_VERSION"))) return false;
  // Sorting by plain bytes: another macOS version sorts Vietnamese differently, and that would break the indexes.
  mustRun(path.join(tools.postgresBin, "initdb"), ["--pgdata", places.data("postgres"), "--username", userInfo().username,
    "--auth-local=peer", "--auth-host=scram-sha-256", "--encoding=UTF8", "--locale=C", "--data-checksums"], { env: { LC_ALL: "C" } });
  return true;
}

/** Makes the role and the database of the services when they are missing. */
export function makeDatabase(pg: Postgres, places: Places): void {
  const password = databasePassword(places);
  const there = pg.sql("postgres", `SELECT 1 FROM pg_roles WHERE rolname = ${text(pg.role)}`).length > 0;
  pg.sql("postgres", `${there ? "ALTER" : "CREATE"} ROLE ${name(pg.role)} LOGIN PASSWORD ${text(password)}`);
  if (!pg.has(pg.database)) pg.create(pg.database);
}
