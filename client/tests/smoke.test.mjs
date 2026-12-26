import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFallbackImage, calculateCartTotals, formatINR } from '../src/utils/format.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.resolve(__dirname, '..', 'src');

describe('Frontend utility smoke tests', () => {
  it('formats INR prices properly', () => {
    assert.equal(formatINR(1299), '₹1,299');
    assert.equal(formatINR(50), '₹50');
  });

  it('computes cart totals with free delivery at ₹1,000+', () => {
    assert.deepEqual(calculateCartTotals([]), { subtotal: 0, deliveryFee: 0, total: 0 });
    assert.deepEqual(
      calculateCartTotals([{ product: { price: 899 }, quantity: 1 }]),
      { subtotal: 899, deliveryFee: 50, total: 949 }
    );
    assert.deepEqual(
      calculateCartTotals([{ product: { price: 500 }, quantity: 2 }]),
      { subtotal: 1000, deliveryFee: 0, total: 1000 }
    );
  });

  it('builds a valid SVG data URL fallback image', () => {
    const url = buildFallbackImage('Teal Kurta', 'Women');
    assert.ok(url.startsWith('data:image/svg+xml'));
  });
});

describe('Design palette & structure smoke checks', () => {
  it('keeps plain CSS inside src/css and avoids pink/purple keywords', () => {
    const cssDir = path.join(srcDir, 'css');
    const files = fs.readdirSync(cssDir).filter((f) => f.endsWith('.css'));
    assert.ok(files.length >= 6, 'Expected modular CSS files inside src/css');

    for (const file of files) {
      const raw = fs.readFileSync(path.join(cssDir, file), 'utf8');
      const content = raw.replace(/\/\*[\s\S]*?\*\//g, '').toLowerCase();
      assert.ok(!content.includes('purple'), `${file} must not use purple`);
      assert.ok(!content.includes('magenta'), `${file} must not use magenta`);
      assert.ok(!content.includes('pink'), `${file} must not use pink`);
      assert.ok(!content.includes('#ff69b4'), `${file} must not use hot pink`);
      assert.ok(!content.includes('#800080'), `${file} must not use purple hex`);
    }
  });
});
