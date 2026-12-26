const mongoose = require('mongoose');
const { env } = require('../config/env');
const { configureSrvDns } = require('../config/db');
const Product = require('../models/Product');
const { slugify } = require('../middleware/validate');
const { PRODUCTS } = require('./seedData');

async function seedProducts() {
  configureSrvDns(env.mongoUri);
  await mongoose.connect(env.mongoUri);
  console.log(`[Seed] Connected to MongoDB: ${mongoose.connection.name}`);

  let inserted = 0;
  let updated = 0;

  for (const item of PRODUCTS) {
    const slug = slugify(item.name);
    const existing = await Product.findOne({ sku: item.sku });
    if (existing) {
      await Product.updateOne({ _id: existing._id }, { $set: { ...item, slug, active: true } });
      updated += 1;
    } else {
      await Product.create({ ...item, slug, active: true });
      inserted += 1;
    }
  }

  console.log(
    `[Seed] Done! Products inserted: ${inserted}, updated: ${updated}, total catalog: ${PRODUCTS.length}`
  );
  console.log(
    `[Seed] Demo alert trigger ready: "Teal Handloom Linen Kurta" (SK-W-001) has stock=6 (ordering 1 drops it to 5).`
  );
  await mongoose.disconnect();
}

seedProducts().catch(async (err) => {
  console.error('[Seed] Failed:', err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
