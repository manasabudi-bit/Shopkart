import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import AdminLayout from '../../components/AdminLayout';
import StatusBadge from '../../components/StatusBadge';
import LoadingState from '../../components/LoadingState';
import ErrorBanner from '../../components/ErrorBanner';
import EmptyState from '../../components/EmptyState';
import { formatDateTime } from '../../utils/format';

const EVENT_TYPES = [
  'ALL',
  'ORDER_VALIDATED',
  'ORDER_CREATED',
  'ORDER_DUPLICATE_PREVENTED',
  'ORDER_STOCK_INSUFFICIENT',
  'STOCK_DECREMENTED',
  'STOCK_RESTORED',
  'STOCK_RESTORE_SKIPPED_DUPLICATE',
  'LOW_STOCK_ALERT_CREATED',
  'LOW_STOCK_ALERT_UPDATED',
  'LOW_STOCK_ALERT_RESOLVED',
  'NOTIFICATION_CUSTOMER_CREATED',
  'NOTIFICATION_ADMIN_CREATED',
  'ORDER_STATUS_CHANGED',
  'INVENTORY_ADJUSTED_BY_ADMIN',
  'EMAIL_HOOK_SKIPPED',
];

export default function AdminAutomationPage() {
  const [logs, setLogs] = useState([]);
  const [summary, setSummary] = useState({ total: 0, success: 0, warning: 0, skipped: 0, failed: 0 });
  const [eventType, setEventType] = useState('ALL');
  const [outcome, setOutcome] = useState('ALL');
  const [orderSearch, setOrderSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadLogs() {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (eventType !== 'ALL') params.set('eventType', eventType);
      if (outcome !== 'ALL') params.set('outcome', outcome);
      if (orderSearch.trim()) params.set('orderNumber', orderSearch.trim());
      params.set('limit', '120');

      const data = await api.get(`/admin/automation-logs?${params.toString()}`);
      setLogs(data.logs || []);
      setSummary(data.summary || { total: 0, success: 0, warning: 0, skipped: 0, failed: 0 });
    } catch (err) {
      setError(err.message || 'Could not load automation activity log.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadLogs();
  }, [eventType, outcome]);

  function handleSearchSubmit(e) {
    e.preventDefault();
    loadLogs();
  }

  return (
    <AdminLayout
      title="Automation Activity Log"
      subtitle="Transparent audit trail of every automated check, stock change, alert, notification, and skipped duplicate."
      actions={
        <button type="button" className="btn btn-teal btn-sm" onClick={loadLogs}>
          Refresh Log
        </button>
      }
    >
      <ErrorBanner message={error} onRetry={loadLogs} />

      <div className="auto-summary-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Events</div>
          <div className="kpi-value">{summary.total}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Success</div>
          <div className="kpi-value" style={{ color: 'var(--success-text)' }}>{summary.success}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Warnings (Alerts)</div>
          <div className="kpi-value" style={{ color: 'var(--warning-text)' }}>{summary.warning}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Skipped / Deduped</div>
          <div className="kpi-value" style={{ color: 'var(--slate-text)' }}>{summary.skipped}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Blocked / Failed</div>
          <div className="kpi-value" style={{ color: 'var(--danger-text)' }}>{summary.failed}</div>
        </div>
      </div>

      <form className="card shop-toolbar" onSubmit={handleSearchSubmit}>
        <div className="form-group">
          <label htmlFor="log-event-type" className="form-label">Event Type</label>
          <select
            id="log-event-type"
            className="form-select"
            value={eventType}
            onChange={(e) => setEventType(e.target.value)}
          >
            {EVENT_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="log-outcome" className="form-label">Outcome</label>
          <select
            id="log-outcome"
            className="form-select"
            value={outcome}
            onChange={(e) => setOutcome(e.target.value)}
          >
            <option value="ALL">All Outcomes</option>
            <option value="success">Success</option>
            <option value="warning">Warning</option>
            <option value="skipped">Skipped</option>
            <option value="failed">Failed</option>
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="log-order" className="form-label">Order Number</label>
          <input
            id="log-order"
            className="form-input"
            placeholder="SK-2026..."
            value={orderSearch}
            onChange={(e) => setOrderSearch(e.target.value)}
          />
        </div>

        <button type="submit" className="btn btn-primary">
          Filter
        </button>
      </form>

      {loading ? (
        <LoadingState message="Loading automation events..." />
      ) : logs.length === 0 ? (
        <EmptyState
          title="No automation events recorded yet"
          description="Place an order, cancel an order, or adjust inventory to watch the workflow log populate in real time."
        />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Event Type</th>
                <th>Related</th>
                <th>Summary</th>
                <th>Outcome</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log._id}>
                  <td style={{ whiteSpace: 'nowrap', fontSize: '0.82rem', color: 'var(--muted)' }}>
                    {formatDateTime(log.timestamp)}
                  </td>
                  <td>
                    <span className="log-event-code">{log.eventType}</span>
                  </td>
                  <td style={{ fontSize: '0.84rem' }}>
                    {log.orderNumber && <div><strong>{log.orderNumber}</strong></div>}
                    {log.productName && <div style={{ color: 'var(--muted)' }}>{log.productName}</div>}
                    {!log.orderNumber && !log.productName && '—'}
                  </td>
                  <td style={{ fontSize: '0.88rem', color: 'var(--charcoal)' }}>{log.summary}</td>
                  <td>
                    <StatusBadge value={log.outcome} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminLayout>
  );
}
