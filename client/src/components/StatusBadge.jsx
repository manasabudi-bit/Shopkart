import React from 'react';

const STATUS_CLASS_MAP = {
  Pending: 'badge-warning',
  Processing: 'badge-navy',
  Shipped: 'badge-teal',
  Delivered: 'badge-success',
  Cancelled: 'badge-danger',
  active: 'badge-warning',
  resolved: 'badge-success',
  success: 'badge-success',
  warning: 'badge-warning',
  skipped: 'badge-slate',
  failed: 'badge-danger',
};

export default function StatusBadge({ value, label }) {
  const cls = STATUS_CLASS_MAP[value] || 'badge-slate';
  return <span className={`badge ${cls}`}>{label || value}</span>;
}
