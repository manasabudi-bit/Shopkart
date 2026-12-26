const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { calculateOrderTotals, createOrder, updateOrderStatus } = require('../src/services/orderService');
const { syncLowStockAlert } = require('../src/services/automationService');
const { requireAdmin } = require('../src/middleware/auth');
const { PRODUCTS } = require('../src/scripts/seedData');

// Minimal faithful in-memory collection implementing the Mongoose methods used by our services.
function createInMemoryCollection({ uniqueFilter } = {}) {
  let seq = 1;
  const docs = [];

  function wrap(data) {
    const doc = data;
    doc.save = async function save() {
      const idx = docs.findIndex((d) => String(d._id) === String(doc._id));
      if (idx >= 0) docs[idx] = doc;
      else docs.push(doc);
      return doc;
    };
    return doc;
  }

  function matches(doc, query = {}) {
    return Object.entries(query).every(([key, cond]) => {
      const val = doc[key];
      if (cond && typeof cond === 'object' && !Array.isArray(cond)) {
        if ('$in' in cond) return cond.$in.map(String).includes(String(val));
        if ('$gte' in cond) return Number(val) >= Number(cond.$gte);
        if ('$ne' in cond) return val !== cond.$ne;
      }
      if (val && typeof val === 'object' && val.toString && cond && cond.toString) {
        return String(val) === String(cond);
      }
      return val === cond;
    });
  }

  function applyUpdate(doc, update = {}) {
    if (update.$set) {
      Object.assign(doc, update.$set);
    }
    if (update.$inc) {
      for (const [k, delta] of Object.entries(update.$inc)) {
        doc[k] = Number(doc[k] || 0) + Number(delta);
      }
    }
    if (update.$push) {
      for (const [k, item] of Object.entries(update.$push)) {
        if (!Array.isArray(doc[k])) doc[k] = [];
        doc[k].push(item);
      }
    }
  }

  return {
    _docs: docs,
    async find(query = {}) {
      return docs.filter((d) => matches(d, query));
    },
    async findOne(query = {}) {
      return docs.find((d) => matches(d, query)) || null;
    },
    async findById(id) {
      return docs.find((d) => String(d._id) === String(id)) || null;
    },
    async create(input) {
      if (Array.isArray(input)) {
        const out = [];
        for (const item of input) out.push(await this.create(item));
        return out;
      }
      if (uniqueFilter && uniqueFilter(docs, input)) {
        const err = new Error('Duplicate key error');
        err.code = 11000;
        throw err;
      }
      const doc = wrap({
        _id: input._id || `id_${seq++}`,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...structuredClone(input),
      });
      docs.push(doc);
      return doc;
    },
    async findOneAndUpdate(query, update) {
      const target = docs.find((d) => matches(d, query));
      if (!target) return null;
      applyUpdate(target, update);
      target.updatedAt = new Date();
      return target;
    },
  };
}

function createFakeModels() {
  const Product = createInMemoryCollection();
  const Order = createInMemoryCollection({
    uniqueFilter: (docs, input) =>
      Boolean(input.idempotencyKey) &&
      docs.some((d) => d.idempotencyKey && d.idempotencyKey === input.idempotencyKey),
  });
  const Notification = createInMemoryCollection();
  const InventoryAlert = createInMemoryCollection({
    uniqueFilter: (docs, input) =>
      input.status === 'active' &&
      docs.some((d) => d.status === 'active' && String(d.product) === String(input.product)),
  });
  const AutomationLog = createInMemoryCollection();

  return { Product, Order, Notification, InventoryAlert, AutomationLog };
}

const TEST_CONFIG = {
  lowStockThreshold: 5,
  freeDeliveryThreshold: 1000,
  deliveryFee: 50,
};

const CUSTOMER = { _id: 'user_cust_1', name: 'Riya Patel', role: 'customer', email: 'riya@example.com' };
const ADMIN = { _id: 'user_admin_1', name: 'Admin User', role: 'admin', email: 'admin@example.com' };
const VALID_ADDRESS = {
  name: 'Riya Patel',
  phone: '9876543210',
  address: '42 MG Road, Indiranagar, Bengaluru 560038',
};

describe('Order totals & delivery fee rules', () => {
  it('charges ₹50 delivery fee when subtotal is below ₹1,000', () => {
    const totals = calculateOrderTotals([{ price: 499, quantity: 1 }], TEST_CONFIG);
    assert.deepEqual(totals, { subtotal: 499, deliveryFee: 50, total: 549 });
  });

  it('gives free delivery when subtotal is exactly ₹1,000', () => {
    const totals = calculateOrderTotals([{ price: 500, quantity: 2 }], TEST_CONFIG);
    assert.deepEqual(totals, { subtotal: 1000, deliveryFee: 0, total: 1000 });
  });

  it('gives free delivery when subtotal exceeds ₹1,000', () => {
    const totals = calculateOrderTotals([{ price: 1299, quantity: 1 }], TEST_CONFIG);
    assert.deepEqual(totals, { subtotal: 1299, deliveryFee: 0, total: 1299 });
  });
});

describe('Order & inventory automation workflow', () => {
  let models;
  let kurta;
  let tee;

  beforeEach(async () => {
    models = createFakeModels();
    kurta = await models.Product.create({
      _id: 'prod_kurta',
      name: 'Teal Handloom Linen Kurta',
      sku: 'SK-W-001',
      category: 'Women',
      price: 1299,
      stock: 6,
      active: true,
    });
    tee = await models.Product.create({
      _id: 'prod_tee',
      name: 'Essential Cotton Crew Tee',
      sku: 'SK-M-008',
      category: 'Men',
      price: 499,
      stock: 2,
      active: true,
    });
  });

  it('ignores client-provided fake prices and computes authoritative server totals', async () => {
    const { order, duplicate } = await createOrder(
      {
        user: CUSTOMER,
        items: [{ productId: tee._id, quantity: 1, size: 'M', price: 1 }],
        customerInfo: VALID_ADDRESS,
        paymentMethod: 'COD',
      },
      { models, useTransactions: false, config: TEST_CONFIG }
    );

    assert.equal(duplicate, false);
    assert.equal(order.subtotal, 499);
    assert.equal(order.deliveryFee, 50);
    assert.equal(order.total, 549);
    assert.equal(order.items[0].price, 499);
  });

  it('rejects insufficient stock and rolls back previously decremented items', async () => {
    await assert.rejects(
      () =>
        createOrder(
          {
            user: CUSTOMER,
            items: [
              { productId: kurta._id, quantity: 1, size: 'M' },
              { productId: tee._id, quantity: 5, size: 'L' },
            ],
            customerInfo: VALID_ADDRESS,
          },
          { models, useTransactions: false, config: TEST_CONFIG }
        ),
      (err) => err.code === 'INSUFFICIENT_STOCK' && err.statusCode === 409
    );

    assert.equal(kurta.stock, 6, 'Kurta stock must remain untouched');
    assert.equal(tee.stock, 2, 'Tee stock must remain untouched');
    assert.equal(models.Order._docs.length, 0);
    assert.ok(
      models.AutomationLog._docs.some((l) => l.eventType === 'ORDER_STOCK_INSUFFICIENT'),
      'Insufficient stock failure must be logged'
    );
  });

  it('creates exactly one low-stock alert when stock drops 6 -> 5 and avoids duplicates at 4', async () => {
    const first = await createOrder(
      {
        user: CUSTOMER,
        items: [{ productId: kurta._id, quantity: 1, size: 'M' }],
        customerInfo: VALID_ADDRESS,
        paymentMethod: 'DEMO_UPI',
        idempotencyKey: 'idem-order-1',
      },
      { models, useTransactions: false, config: TEST_CONFIG }
    );

    assert.equal(kurta.stock, 5);
    assert.equal(first.order.total, 1299);
    assert.equal(first.order.deliveryFee, 0);
    assert.equal(models.InventoryAlert._docs.length, 1);
    assert.equal(models.InventoryAlert._docs[0].status, 'active');
    assert.equal(models.InventoryAlert._docs[0].currentStock, 5);

    // Check customer & admin in-app notifications
    assert.ok(
      models.Notification._docs.some(
        (n) => n.recipientRole === 'customer' && n.type === 'ORDER_CONFIRMED'
      )
    );
    assert.ok(
      models.Notification._docs.some(
        (n) => n.recipientRole === 'admin' && n.type === 'NEW_ORDER_ADMIN'
      )
    );
    assert.ok(
      models.Notification._docs.some(
        (n) => n.recipientRole === 'admin' && n.type === 'LOW_STOCK_ADMIN'
      )
    );

    // Second order drops stock from 5 -> 4; MUST NOT create duplicate active alert
    await createOrder(
      {
        user: CUSTOMER,
        items: [{ productId: kurta._id, quantity: 1, size: 'L' }],
        customerInfo: VALID_ADDRESS,
        idempotencyKey: 'idem-order-2',
      },
      { models, useTransactions: false, config: TEST_CONFIG }
    );

    assert.equal(kurta.stock, 4);
    const activeAlerts = models.InventoryAlert._docs.filter((a) => a.status === 'active');
    assert.equal(activeAlerts.length, 1, 'Only one active alert should exist per product');
    assert.equal(activeAlerts[0].currentStock, 4);
    assert.ok(
      models.AutomationLog._docs.some((l) => l.eventType === 'LOW_STOCK_ALERT_UPDATED')
    );

    // Restock above 5 -> auto-resolves the alert
    kurta.stock = 12;
    const resolution = await syncLowStockAlert(kurta, {
      models,
      threshold: 5,
      reason: 'Admin restocked',
    });
    assert.equal(resolution.action, 'resolved');
    assert.equal(models.InventoryAlert._docs[0].status, 'resolved');
    assert.equal(models.InventoryAlert._docs[0].resolvedByStock, 12);
  });

  it('prevents duplicate order submission with the same idempotencyKey', async () => {
    const first = await createOrder(
      {
        user: CUSTOMER,
        items: [{ productId: kurta._id, quantity: 1, size: 'M' }],
        customerInfo: VALID_ADDRESS,
        idempotencyKey: 'same-key-123',
      },
      { models, useTransactions: false, config: TEST_CONFIG }
    );
    const second = await createOrder(
      {
        user: CUSTOMER,
        items: [{ productId: kurta._id, quantity: 1, size: 'M' }],
        customerInfo: VALID_ADDRESS,
        idempotencyKey: 'same-key-123',
      },
      { models, useTransactions: false, config: TEST_CONFIG }
    );

    assert.equal(first.duplicate, false);
    assert.equal(second.duplicate, true);
    assert.equal(second.order._id, first.order._id);
    assert.equal(kurta.stock, 5, 'Stock must only be decremented once');
    assert.equal(models.Order._docs.length, 1);
    assert.ok(
      models.AutomationLog._docs.some((l) => l.eventType === 'ORDER_DUPLICATE_PREVENTED')
    );
  });

  it('restores stock EXACTLY ONCE when an order is cancelled multiple times and resolves alert', async () => {
    const { order } = await createOrder(
      {
        user: CUSTOMER,
        items: [{ productId: kurta._id, quantity: 1, size: 'M' }],
        customerInfo: VALID_ADDRESS,
      },
      { models, useTransactions: false, config: TEST_CONFIG }
    );

    assert.equal(kurta.stock, 5);
    assert.equal(models.InventoryAlert._docs[0].status, 'active');

    const firstCancel = await updateOrderStatus(
      { orderId: order._id, newStatus: 'Cancelled', actorUser: ADMIN },
      { models, useTransactions: false, config: TEST_CONFIG }
    );
    assert.equal(firstCancel.stockRestoredNow, true);
    assert.equal(kurta.stock, 6);
    assert.equal(models.InventoryAlert._docs[0].status, 'resolved', 'Alert should auto-resolve at stock 6');

    const secondCancel = await updateOrderStatus(
      { orderId: order._id, newStatus: 'Cancelled', actorUser: ADMIN },
      { models, useTransactions: false, config: TEST_CONFIG }
    );
    assert.equal(secondCancel.stockRestoredNow, false);
    assert.equal(kurta.stock, 6, 'Stock must NEVER be double-restored');
    assert.ok(
      models.AutomationLog._docs.some((l) => l.eventType === 'STOCK_RESTORE_SKIPPED_DUPLICATE')
    );
  });

  it('creates customer notification on order status update', async () => {
    const { order } = await createOrder(
      {
        user: CUSTOMER,
        items: [{ productId: kurta._id, quantity: 1, size: 'M' }],
        customerInfo: VALID_ADDRESS,
      },
      { models, useTransactions: false, config: TEST_CONFIG }
    );

    await updateOrderStatus(
      { orderId: order._id, newStatus: 'Shipped', actorUser: ADMIN, note: 'Courier picked up package.' },
      { models, useTransactions: false, config: TEST_CONFIG }
    );

    assert.equal(order.status, 'Shipped');
    const statusNotif = models.Notification._docs.find(
      (n) => n.recipientRole === 'customer' && n.type === 'ORDER_STATUS_UPDATED'
    );
    assert.ok(statusNotif, 'Customer should receive status update notification');
    assert.match(statusNotif.title, /Shipped/);
  });
});

describe('Admin authorization middleware', () => {
  function mockRes() {
    return {
      statusCode: 200,
      body: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        this.body = payload;
        return this;
      },
    };
  }

  it('returns 401 when unauthenticated', () => {
    const res = mockRes();
    let called = false;
    requireAdmin({}, res, () => {
      called = true;
    });
    assert.equal(called, false);
    assert.equal(res.statusCode, 401);
  });

  it('returns 403 when authenticated as customer', () => {
    const res = mockRes();
    let called = false;
    requireAdmin({ user: CUSTOMER }, res, () => {
      called = true;
    });
    assert.equal(called, false);
    assert.equal(res.statusCode, 403);
  });

  it('calls next() when authenticated as admin', () => {
    const res = mockRes();
    let called = false;
    requireAdmin({ user: ADMIN }, res, () => {
      called = true;
    });
    assert.equal(called, true);
  });
});

describe('Seed catalog requirements', () => {
  it('contains at least 30 realistic products across Women, Men, and Kids only', () => {
    assert.ok(PRODUCTS.length >= 30, `Expected >=30 products, got ${PRODUCTS.length}`);
    const allowed = new Set(['Women', 'Men', 'Kids']);
    for (const p of PRODUCTS) {
      assert.ok(allowed.has(p.category), `Unexpected category: ${p.category}`);
      assert.ok(p.price > 0);
      assert.ok(p.stock >= 0);
      assert.ok(p.image.startsWith('https://'));
    }
  });

  it('seeds at least one product with stock === 6 for the low-stock automation demo', () => {
    const trigger = PRODUCTS.find((p) => p.stock === 6);
    assert.ok(trigger, 'Expected one product with stock === 6');
  });
});
