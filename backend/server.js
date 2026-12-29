const http = require('http');
const env = require('./config/env');
const { connectDB, disconnectDB, supportsTransactions } = require('./config/db');
const { createApp } = require('./app');
const { initSocket } = require('./socket');
const { releaseExpiredReservations } = require('./services/inventoryService');
const { isGeminiConfigured } = require('./ai/assistant');

let sweepTimer = null;

async function start() {
  try {
    await connectDB();
    const app = createApp();
    const httpServer = http.createServer(app);
    initSocket(httpServer);

    // Periodic sweep for expired inventory reservations (every 60s)
    sweepTimer = setInterval(async () => {
      try {
        const res = await releaseExpiredReservations();
        if (res.releasedCount > 0) {
          console.log(`[Inventory] Released ${res.releasedCount} expired reservation(s) across ${res.expiredDraftCount} draft(s).`);
        }
      } catch (err) {
        console.error('[Inventory] Expiration sweep failed:', err.message);
      }
    }, 60 * 1000);
    if (sweepTimer.unref) sweepTimer.unref();

    httpServer.listen(env.port, () => {
      console.log(`\n🚀 ShopBot AI Backend running on http://localhost:${env.port}`);
      console.log(`   Environment:     ${env.nodeEnv}`);
      console.log(`   AI Provider:     ${isGeminiConfigured() ? `Gemini (${env.geminiModel})` : 'Deterministic Fallback Mode'}`);
      console.log(`   DB Transactions: ${supportsTransactions() ? 'Replica Set ACID Enabled' : 'Standalone Atomic Fallback Mode'}\n`);
    });

    const shutdown = async () => {
      console.log('\nShutting down ShopBot AI gracefully...');
      if (sweepTimer) clearInterval(sweepTimer);
      httpServer.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (err) {
    console.error('Failed to start ShopBot AI backend:', err);
    process.exit(1);
  }
}

if (require.main === module) {
  start();
}

module.exports = { start };
