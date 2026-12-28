import mongoose, { type ClientSession } from "mongoose";

let cachedSupportsTransactions: boolean | null = null;

/** Checks whether connected MongoDB supports multi-document ACID transactions (replica set / mongos). */
export async function supportsMongoTransactions(): Promise<boolean> {
  if (cachedSupportsTransactions !== null) {
    return cachedSupportsTransactions;
  }
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return false;
  }

  try {
    const info = await mongoose.connection.db.admin().command({ hello: 1 });
    cachedSupportsTransactions = Boolean(info.setName) || info.msg === "isdbgrid";
  } catch {
    cachedSupportsTransactions = false;
  }
  return cachedSupportsTransactions;
}

export function resetTransactionCapabilityCache(): void {
  cachedSupportsTransactions = null;
}

/** Runs `work` inside a MongoDB transaction when replica-set supported, otherwise passes `null` session. */
export async function runWithOptionalTransaction<T>(
  work: (session: ClientSession | null) => Promise<T>
): Promise<T> {
  const canTransact = await supportsMongoTransactions();
  if (!canTransact) {
    return work(null);
  }

  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
