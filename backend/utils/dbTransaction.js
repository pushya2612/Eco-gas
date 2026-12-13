import mongoose from 'mongoose';

/**
 * Executes `fn(session)` inside a MongoDB multi-document transaction when
 * connected to a replica set, or falls back to `fn(null)` on standalone/memory
 * servers where multi-document transactions are unsupported.
 */
export const runWithOptionalTransaction = async (fn) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } catch (err) {
    const msg = String(err?.message || '');
    const isStandaloneUnsupported =
      err?.code === 20 ||
      err?.codeName === 'IllegalOperation' ||
      msg.includes('Transaction numbers are only allowed on a replica set member');
    if (isStandaloneUnsupported) {
      return fn(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
};
