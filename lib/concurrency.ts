// CAMPUSOS v7 item 6 — concurrency-safe writes.
//
// Booking conflict-check+create and approval decisions run inside a Prisma
// interactive transaction so the check and the write cannot be split by a
// simultaneous request:
//  - Postgres (production, DATABASE_URL postgres:// or postgresql://):
//    SERIALIZABLE isolation, plus a transaction-scoped advisory lock
//    (pg_advisory_xact_lock) keyed by the contended resource where a caller
//    supplies a lock key (booking resource+date). Serialization failures
//    (Prisma P2034 / SQLSTATE 40001) and deadlocks (40P01) are retried a
//    bounded number of times; on retry the conflict/status precondition is
//    re-evaluated against the winner's committed state.
//  - SQLite (local demo): Prisma interactive transaction; SQLITE_BUSY /
//    "database is locked" is retried the same way. SQLite is a single-file,
//    single-writer database, so this is a local-demo guarantee only — the
//    cross-instance guarantee is the Postgres path above.
// Approval decisions additionally use a status-precondition update
// (updateMany where status = expected; count must be 1, else 409), so two
// simultaneous approve/reject calls cannot both win even if both read the
// pre-decision state first.
import { prisma } from "./prisma";
import type { Prisma } from "@prisma/client";

export type Tx = Prisma.TransactionClient;

export function isPostgres(): boolean {
  return /^postgres(ql)?:\/\//i.test(process.env.DATABASE_URL || "");
}

function isRetryable(error: unknown): boolean {
  const e = error as { code?: string; message?: string };
  const msg = `${e?.code || ""} ${e?.message || String(error)}`;
  return (
    e?.code === "P2034" || // Prisma: transaction failed due to write conflict / deadlock
    e?.code === "P2028" || e?.code === "P1008" || // transaction timeout under contention (SQLite repeated Submit)
    /timed out|timeout/i.test(msg) ||
    /40001|40P01|serialization failure|could not serialize|deadlock detected/i.test(msg) ||
    /SQLITE_BUSY|database is locked|database table is locked/i.test(msg)
  );
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Run `fn` in an interactive transaction (serializable on Postgres),
 * retrying bounded times on serialization/deadlock/SQLite-busy failures.
 * `lockKey`, when given and the provider is Postgres, takes a
 * transaction-scoped advisory lock on that key first, serialising all
 * contenders for the same resource+date across instances.
 */
export async function withTransaction<T>(
  fn: (tx: Tx) => Promise<T>,
  opts: { lockKey?: string; maxAttempts?: number } = {},
): Promise<T> {
  const maxAttempts = opts.maxAttempts ?? 4;
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await prisma.$transaction(
        async (tx) => {
          if (opts.lockKey && isPostgres()) {
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${opts.lockKey}, 0))`;
          }
          return fn(tx);
        },
        isPostgres()
          ? { isolationLevel: "Serializable", maxWait: 10000, timeout: 20000 }
          : { maxWait: 10000, timeout: 20000 },
      );
    } catch (error) {
      lastError = error;
      if (!isRetryable(error) || attempt === maxAttempts) throw error;
      await sleep(50 * attempt + Math.floor(Math.random() * 50));
    }
  }
  throw lastError;
}

/** Audit row written inside the caller's transaction (atomic with the change). */
export async function auditTx(
  tx: Tx,
  actorId: number | null,
  actorName: string,
  action: string,
  entity: string,
  entityId: number | undefined,
  detail = "",
) {
  await tx.auditLog.create({ data: { actorId, actorName, action, entity, entityId, detail } });
}
