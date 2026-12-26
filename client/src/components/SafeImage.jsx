import React, { useMemo, useState } from 'react';
import { buildFallbackImage } from '../utils/format';

export default function SafeImage({ src, alt, category, className = '', loading = 'lazy' }) {
  const [failed, setFailed] = useState(false);
  const fallback = useMemo(() => buildFallbackImage(alt, category), [alt, category]);

  return (
    <img
      src={failed || !src ? fallback : src}
      alt={alt || 'ShopKart fashion item'}
      className={className}
      loading={loading}
      onError={() => setFailed(true)}
    />
  );
}
