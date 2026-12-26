export const FREE_DELIVERY_THRESHOLD = 1000;
export const DELIVERY_FEE = 50;
export const LOW_STOCK_THRESHOLD = 5;

export function formatINR(amount) {
  const num = Number(amount) || 0;
  return `₹${num.toLocaleString('en-IN')}`;
}

export function calculateCartTotals(items) {
  const subtotal = (items || []).reduce(
    (sum, item) => sum + Number(item.product?.price ?? item.price ?? 0) * Number(item.quantity || 0),
    0
  );
  const deliveryFee = subtotal === 0 ? 0 : subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE;
  const total = subtotal + deliveryFee;
  return { subtotal, deliveryFee, total };
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function buildFallbackImage(label = 'ShopKart', category = 'Fashion') {
  const paletteMap = {
    Women: { bg: '#E6F0EF', fg: '#087F78', accent: '#14283F' },
    Men: { bg: '#E8EDF3', fg: '#14283F', accent: '#087F78' },
    Kids: { bg: '#F4F1E8', fg: '#252B33', accent: '#087F78' },
  };
  const colors = paletteMap[category] || paletteMap.Women;
  const safeLabel = String(label).slice(0, 28).replace(/[<>&"']/g, '');
  const safeCat = String(category).slice(0, 14).replace(/[<>&"']/g, '');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500">
    <rect width="400" height="500" fill="${colors.bg}"/>
    <rect x="28" y="28" width="344" height="444" rx="16" fill="none" stroke="${colors.accent}" stroke-opacity="0.16" stroke-width="2"/>
    <circle cx="200" cy="200" r="56" fill="${colors.fg}" fill-opacity="0.14"/>
    <path d="M172 208 L200 162 L228 208 L220 236 L180 236 Z" fill="${colors.fg}" fill-opacity="0.65"/>
    <text x="200" y="294" text-anchor="middle" font-family="Georgia, serif" font-size="22" fill="${colors.accent}">ShopKart</text>
    <text x="200" y="324" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" letter-spacing="2" fill="${colors.fg}">${safeCat.toUpperCase()}</text>
    <text x="200" y="356" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" fill="#252B33">${safeLabel}</text>
  </svg>`;

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}
