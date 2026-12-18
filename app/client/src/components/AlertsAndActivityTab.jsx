import { useState } from 'react';
import {
  Archive,
  Bell,
  BellPlus,
  Download,
  Lock,
  Mail,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  archiveStaleItems,
  createAlert,
  deleteAlert,
  downloadItemsCsv,
} from '../api/itemsApi.js';

function formatLogTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

export function AlertsAndActivityTab({
  alerts,
  logs,
  currentUser,
  isModerator,
  moderatorToken,
  sessionToken,
  onAlertsChanged,
  onOpenAuthModal,
  onNotify,
}) {
  const [keyword, setKeyword] = useState('');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [isSaving, setIsSaving] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const [error, setError] = useState('');

  const handleSubscribe = async (event) => {
    event.preventDefault();
    setError('');
    setIsSaving(true);
    try {
      await createAlert({ keyword, email });
      setKeyword('');
      onAlertsChanged();
      onNotify(`Subscribed to alerts for "${keyword.trim()}".`);
    } catch (err) {
      setError(err.message || 'Could not create alert.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteAlert = async (alert) => {
    try {
      await deleteAlert(alert.id, moderatorToken, sessionToken);
      onAlertsChanged();
      onNotify(`Removed alert for "${alert.keyword}".`);
    } catch (err) {
      setError(err.message || 'Could not delete alert.');
    }
  };

  const handleExportCsv = async () => {
    setError('');
    setIsExporting(true);
    try {
      await downloadItemsCsv(moderatorToken, sessionToken);
      onNotify('Exported lost-and-found-export.csv');
    } catch (err) {
      setError(err.message || 'Could not export CSV.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleArchiveStale = async () => {
    setError('');
    setIsArchiving(true);
    try {
      const result = await archiveStaleItems(30, moderatorToken, sessionToken);
      onAlertsChanged();
      onNotify(
        result.archivedCount > 0
          ? `Archived ${result.archivedCount} notice(s) older than 30 days.`
          : 'No unclaimed notices older than 30 days to archive.'
      );
    } catch (err) {
      setError(err.message || 'Could not archive stale notices.');
    } finally {
      setIsArchiving(false);
    }
  };

  return (
    <div className="alerts-layout">
      <section className="panel-card">
        <div className="panel-card__header">
          <div>
            <h2>
              <Bell size={18} aria-hidden="true" /> Keyword Alerts
            </h2>
            <p>Get alerted when a new notice matches your keyword (e.g., &ldquo;Keys&rdquo;).</p>
          </div>
        </div>

        {error && (
          <div className="alert alert--error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubscribe} className="report-form">
          <div className="field-row">
            <div className="field">
              <label htmlFor="alertKeyword">Keyword</label>
              <input
                id="alertKeyword"
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder='e.g. "Keys", "AirPods", "Library"'
                required
              />
            </div>

            <div className="field">
              <label htmlFor="alertEmail">Email Address</label>
              <input
                id="alertEmail"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>
          </div>

          <button type="submit" className="btn btn--primary" disabled={isSaving}>
            <BellPlus size={16} aria-hidden="true" />
            <span>{isSaving ? 'Subscribing...' : 'Subscribe to Alert'}</span>
          </button>
        </form>

        <div className="sublist">
          <h3>Active Subscriptions ({alerts.length})</h3>
          {alerts.length === 0 ? (
            <p className="muted-copy">No keyword alerts configured yet.</p>
          ) : (
            <ul className="chip-list">
              {alerts.map((alert) => (
                <li key={alert.id} className="alert-item">
                  <div>
                    <strong>&ldquo;{alert.keyword}&rdquo;</strong>
                    <span>{alert.emailMasked}</span>
                  </div>
                  {isModerator && (
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => handleDeleteAlert(alert)}
                      aria-label={`Remove alert for ${alert.keyword}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <div className="alerts-side">
        <section className="panel-card">
          <div className="panel-card__header">
            <div>
              <h2>
                <ShieldCheck size={18} aria-hidden="true" /> Security Desk &amp; Export
              </h2>
              <p>Moderate posts, view masked contact logs, or export records to CSV.</p>
            </div>
          </div>

          {isModerator ? (
            <div className="desk-actions">
              <div className="desk-status">
                <span className="live-dot" aria-hidden="true" />
                <span>Moderator Desk Mode unlocked</span>
              </div>
              <button
                type="button"
                className="btn btn--primary"
                onClick={handleExportCsv}
                disabled={isExporting}
              >
                <Download size={16} aria-hidden="true" />
                <span>{isExporting ? 'Exporting...' : 'Export All Items (CSV)'}</span>
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={handleArchiveStale}
                disabled={isArchiving}
              >
                <Archive size={16} aria-hidden="true" />
                <span>{isArchiving ? 'Archiving...' : 'Archive Stale Notices (30d+)'}</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn--ghost"
              onClick={onOpenAuthModal}
            >
              <Lock size={16} aria-hidden="true" />
              <span>Manager Sign In (CSV &amp; Moderation)</span>
            </button>
          )}
        </section>

        <section className="panel-card">
          <div className="panel-card__header">
            <div>
              <h2>
                <Mail size={18} aria-hidden="true" /> Notification &amp; Activity Feed
              </h2>
              <p>Recent contact inquiries, alert matches, and claim updates.</p>
            </div>
          </div>

          {logs.length === 0 ? (
            <p className="muted-copy">No recent notifications yet.</p>
          ) : (
            <ul className="activity-list">
              {logs.map((log) => (
                <li key={log.id} className="activity-item">
                  <span className={`activity-tag activity-tag--${log.eventType}`}>
                    {log.eventType.replace('_', ' ')}
                  </span>
                  <p>{log.message}</p>
                  <time>{formatLogTime(log.createdAt)}</time>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
