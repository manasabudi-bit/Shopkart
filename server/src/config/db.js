const dns = require('dns');
const mongoose = require('mongoose');
const { env } = require('./env');

let supportsTransactions = false;

/**
 * Workaround for Windows/Node.js environments where c-ares defaults to 127.0.0.1
 * and rejects MongoDB Atlas `mongodb+srv://` SRV lookups with ECONNREFUSED.
 */
function configureSrvDns(uri = env.mongoUri) {
  if (!uri || !uri.startsWith('mongodb+srv://')) return;
  const custom = (process.env.DNS_SERVERS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (custom.length > 0) {
    dns.setServers(custom);
    return;
  }

  const current = dns.getServers();
  const onlyLoopback =
    current.length > 0 && current.every((addr) => addr === '127.0.0.1' || addr === '::1');
  if (onlyLoopback) {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }
}

async function detectTransactionSupport() {
  if (env.useTransactions === 'false') {
    supportsTransactions = false;
    return false;
  }
  try {
    const admin = mongoose.connection.db.admin();
    const hello = await admin.command({ hello: 1 });
    const isReplicaSet = Boolean(hello.setName);
    const isMongos = hello.msg === 'isdbgrid';
    supportsTransactions = isReplicaSet || isMongos;
    return supportsTransactions;
  } catch (err) {
    supportsTransactions = false;
    return false;
  }
}

async function connectDB(uri = env.mongoUri) {
  configureSrvDns(uri);
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  const tx = await detectTransactionSupport();
  console.log(
    `[ShopKart] MongoDB connected (${mongoose.connection.name}) | Transactions: ${
      tx ? 'ENABLED (replica set / mongos)' : 'FALLBACK (atomic conditional updates — standalone server)'
    }`
  );
  return { supportsTransactions: tx };
}

function areTransactionsSupported() {
  if (env.useTransactions === 'false') return false;
  if (env.useTransactions === 'true') return true;
  return supportsTransactions;
}

module.exports = {
  configureSrvDns,
  connectDB,
  detectTransactionSupport,
  areTransactionsSupported,
};
