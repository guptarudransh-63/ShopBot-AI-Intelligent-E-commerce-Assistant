const mongoose = require('mongoose');
const env = require('./env');

let transactionsSupported = null;

async function connectDB(uri = env.mongoUri) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    autoIndex: !env.isProd,
    serverSelectionTimeoutMS: 10000,
  });

  await detectTransactionSupport();
  return mongoose.connection;
}

async function detectTransactionSupport() {
  try {
    const admin = mongoose.connection.db.admin();
    const status = await admin.command({ hello: 1 });
    transactionsSupported = Boolean(status.setName || status.msg === 'isdbgrid');
  } catch {
    transactionsSupported = false;
  }
  return transactionsSupported;
}

function supportsTransactions() {
  return transactionsSupported === true;
}

/**
 * Executes work inside a MongoDB multi-document transaction when running on a
 * replica set or mongos. Falls back gracefully to non-transactional execution
 * (caller must still use atomic conditional updates & rollback logic) on
 * standalone mongod deployments.
 */
async function withOptionalTransaction(work) {
  if (transactionsSupported === null && mongoose.connection.readyState === 1) {
    await detectTransactionSupport();
  }

  if (!supportsTransactions()) {
    return work(null);
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (err) {
    // Error code 20: IllegalOperation (standalone server)
    if (err && (err.code === 20 || /Transaction numbers are only allowed/i.test(err.message || ''))) {
      transactionsSupported = false;
      return work(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    transactionsSupported = null;
  }
}

module.exports = {
  connectDB,
  disconnectDB,
  detectTransactionSupport,
  supportsTransactions,
  withOptionalTransaction,
};
