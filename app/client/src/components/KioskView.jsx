import { useEffect, useState } from 'react';
import {
  ClipboardList,
  ImageOff,
  Mail,
  MapPin,
  Minimize2,
  Moon,
  RefreshCw,
  Sun,
  Tag,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { resolveImageUrl } from '../api/itemsApi.js';

export function KioskView({
  items,
  isLoading,
  theme,
  onToggleTheme,
  onRefresh,
  onOpenLightbox,
  onExit,
}) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const clockTimer = setInterval(() => setNow(new Date()), 1000);
    const refreshTimer = setInterval(() => onRefresh(), 30000);
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onExit();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      clearInterval(clockTimer);
      clearInterval(refreshTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onExit, onRefresh]);

  const timeString = now.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
  const dateString = now.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
  const boardUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${import.meta.env.BASE_URL || '/'}`
      : 'http://localhost:5173/';

  return (
    <div className="kiosk-shell">
      <header className="kiosk-header">
        <div className="kiosk-header__brand">
          <div className="brand__badge" aria-hidden="true">
            <ClipboardList size={24} />
          </div>
          <div>
            <h1>Lost &amp; Found — Zen Mode</h1>
            <p>
              Live real-time sync • {items.length}{' '}
              {items.length === 1 ? 'active notice' : 'active notices'}
            </p>
          </div>
        </div>

        <div className="kiosk-header__right">
          <div className="kiosk-qr" title={`Scan to open ${boardUrl}`}>
            <div className="kiosk-qr__box">
              <QRCodeSVG value={boardUrl} size={56} includeMargin={false} />
            </div>
            <div className="kiosk-qr__text">
              <strong>Scan to Claim</strong>
              <span>Open on your phone</span>
            </div>
          </div>

          <div className="kiosk-clock" aria-label="Current time">
            <strong>{timeString}</strong>
            <span>{dateString}</span>
          </div>

          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={onRefresh}
            disabled={isLoading}
          >
            <RefreshCw size={15} className={isLoading ? 'spin' : ''} aria-hidden="true" />
            <span>Sync</span>
          </button>

          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          <button type="button" className="btn btn--primary btn--sm" onClick={onExit}>
            <Minimize2 size={15} aria-hidden="true" />
            <span>Exit Zen Mode</span>
          </button>
        </div>
      </header>

      <main className="kiosk-main">
        {items.length === 0 ? (
          <div className="kiosk-empty">
            <ClipboardList size={48} aria-hidden="true" />
            <h2>No Active Lost Notices</h2>
            <p>
              All reported items have been returned to their owners. Scan the QR code or
              exit Zen Mode to post a notice.
            </p>
          </div>
        ) : (
          <div className="kiosk-grid">
            {items.map((item) => {
              const imageSrc = resolveImageUrl(item.imageUrl);
              return (
                <article key={item.id} className="kiosk-card">
                  <div className="kiosk-card__media">
                    {imageSrc ? (
                      <button
                        type="button"
                        className="notice-card__img-btn"
                        onClick={() => onOpenLightbox?.(item)}
                        aria-label={`View full-size photo of ${item.itemName}`}
                      >
                        <img src={imageSrc} alt={item.itemName} />
                      </button>
                    ) : (
                      <div className="notice-card__placeholder" aria-hidden="true">
                        <ImageOff size={32} />
                        <span>No photo</span>
                      </div>
                    )}
                    <div className="badge-row">
                      <span className="status-pill">{item.status}</span>
                      <span className="type-pill">
                        <Tag size={11} aria-hidden="true" /> {item.category || 'Other'}
                      </span>
                    </div>
                  </div>

                  <div className="kiosk-card__body">
                    <h2>{item.itemName}</h2>
                    {item.description && (
                      <p className="kiosk-card__desc">{item.description}</p>
                    )}
                    <p className="kiosk-card__row">
                      <MapPin size={17} aria-hidden="true" />
                      <span>{item.locationFound}</span>
                    </p>
                    <p className="kiosk-card__row">
                      <Mail size={17} aria-hidden="true" />
                      <span>{item.contactEmailMasked || item.contactEmail}</span>
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
