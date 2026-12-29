const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-key-for-shopbot-ai-verification';
process.env.GEMINI_API_KEY = '';

let mongoServer;

beforeAll(async () => {
  const opts = {};
  if (process.env.MONGOMS_SYSTEM_BINARY) {
    opts.binary = {
      systemBinary: process.env.MONGOMS_SYSTEM_BINARY,
      checkMD5: false,
      version: process.env.MONGOMS_VERSION || undefined,
    };
  }
  mongoServer = await MongoMemoryServer.create(opts);
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);
});

afterEach(async () => {
  if (mongoose.connection.readyState === 1) {
    const collections = mongoose.connection.collections;
    for (const key of Object.keys(collections)) {
      await collections[key].deleteMany({});
    }
  }
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});
