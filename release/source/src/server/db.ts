import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from "pg";
import { sha256 } from "@/server/tokens";

export type BoundSession = {
  userId: string;
  organizationId: string;
  role: "owner" | "member";
  email: string;
  displayName: string;
  mfaPassed: boolean;
  emailVerified: boolean;
  membershipId: string;
};

type BoundRow = {
  user_id: string;
  organization_id: string;
  role: string;
  email: string;
  display_name: string;
  mfa_passed: boolean;
  email_verified: boolean;
  membership_id: string;
};

const globalForDb = globalThis as unknown as { activleadPool?: Pool };

export function getPool(): Pool {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
  if (!globalForDb.activleadPool) {
    globalForDb.activleadPool = new Pool({ connectionString: url, max: 10 });
  }
  return globalForDb.activleadPool;
}

export async function appQuery<T extends QueryResultRow>(text: string, params: unknown[] = []): Promise<QueryResult<T>> {
  return getPool().query<T>(text, params);
}

function mapSession(row: BoundRow): BoundSession {
  return {
    userId: row.user_id,
    organizationId: row.organization_id,
    role: row.role === "owner" ? "owner" : "member",
    email: row.email,
    displayName: row.display_name,
    mfaPassed: row.mfa_passed,
    emailVerified: row.email_verified,
    membershipId: row.membership_id,
  };
}

export async function withUser<T>(
  rawToken: string,
  fn: (client: PoolClient, session: BoundSession) => Promise<T>,
): Promise<T | null> {
  const client = await getPool().connect();
  let finished = false;
  try {
    await client.query("BEGIN");
    const bound = await client.query<BoundRow>("SELECT * FROM private.bind_session($1)", [sha256(rawToken)]);
    const row = bound.rows[0];
    if (!row) {
      await client.query("ROLLBACK");
      finished = true;
      return null;
    }
    const value = await fn(client, mapSession(row));
    await client.query("COMMIT");
    finished = true;
    return value;
  } catch (error) {
    if (!finished) await client.query("ROLLBACK");
    throw error;
  } finally {
    try {
      await client.query("SELECT private.clear_session()");
      client.release();
    } catch {
      client.release(true);
    }
  }
}
