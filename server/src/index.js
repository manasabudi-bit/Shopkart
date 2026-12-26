const { env, assertRuntimeEnv } = require('./config/env');
const { connectDB } = require('./config/db');
const { createApp } = require('./app');

async function start() {
  assertRuntimeEnv();
  await connectDB(env.mongoUri);

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`[ShopKart] API server listening on http://localhost:${env.port}`);
  });
}

start().catch((err) => {
  console.error('[ShopKart] Failed to start server:', err.message);
  process.exit(1);
});
