import {
  CheckCircle2,
  Clock,
  Flag,
  ImageOff,
  Mail,
  MapPin,
  Maximize2,
  Printer,
  RotateCcw,
  Tag,
  Trash2,
} from 'lucide-react';
import { resolveImageUrl } from '../api/itemsApi.js';

function formatTimestamp(isoString) {
  if (!isoString) return 'Just now';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Recently';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getAgeDays(isoString) {
  if (!isoString) return 0;
  const created = new Date(isoString).getTime();
  if (Number.isNaN(created)) return 0;
  return Math.floor((Date.now() - created) / (1000 * 60 * 60 * 24));
}

export function ItemCard({
  item,
  isModerator = false,
  onOpenClaim,
  onUnclaim,
  onOpenContact,
  onOpenLightbox,
  onOpenFlyer,
  onToggleFlag,
  onDelete,
  busyId,
}) {
  const imageSrc = resolveImageUrl(item.imageUrl);
  const isClaimed = item.status === 'Claimed';
  const isFlagged = item.moderationStatus === 'flagged';
  const isStale = !isClaimed && getAgeDays(item.createdAt) >= 30;
  const isBusy = busyId === item.id;

  return (
    <article
      className={`notice-card ${isFlagged ? 'notice-card--flagged' : ''} ${
        isStale ? 'notice-card--stale' : ''
      }`}
    >
      <div className="notice-card__media">
        {imageSrc ? (
          <button
            type="button"
            className="notice-card__img-btn"
            onClick={() => onOpenLightbox?.(item)}
            aria-label={`View full-size photo of ${item.itemName}`}
          >
            <img
              src={imageSrc}
              alt={item.itemName}
              className="notice-card__img"
              loading="lazy"
            />
            <span className="zoom-hint" aria-hidden="true">
              <Maximize2 size={14} />
            </span>
          </button>
        ) : (
          <div className="notice-card__placeholder" aria-hidden="true">
            <ImageOff size={28} />
            <span>No photo attached</span>
          </div>
        )}
        <div className="badge-row">
          <span className={`status-pill ${isClaimed ? 'status-pill--claimed' : ''}`}>
            {item.status}
          </span>
          <span className={`type-pill ${item.postType === 'Lost' ? 'type-pill--lost' : ''}`}>
            {item.postType === 'Lost' ? 'Lost Report' : 'Found Item'}
          </span>
          {isStale && (
            <span className="type-pill type-pill--stale" title="Unclaimed for 30+ days">
              30+ days old
            </span>
          )}
          {isFlagged && <span className="type-pill type-pill--flagged">Flagged</span>}
        </div>
      </div>

      <div className="notice-card__body">
        <div className="notice-card__top">
          <h2 className="notice-card__title">{item.itemName}</h2>
          <span className="category-chip">
            <Tag size={12} aria-hidden="true" />
            <span>{item.category || 'Other'}</span>
          </span>
        </div>

        {item.description && (
          <p className="notice-card__desc">{item.description}</p>
        )}

        <dl className="notice-card__meta">
          <div className="meta-row">
            <dt className="sr-only">Location</dt>
            <MapPin size={15} className="meta-icon" aria-hidden="true" />
            <dd>{item.locationFound}</dd>
          </div>

          <div className="meta-row">
            <dt className="sr-only">Contact</dt>
            <Mail size={15} className="meta-icon" aria-hidden="true" />
            <dd className="contact-row">
              <span>{item.contactEmailMasked || item.contactEmail}</span>
              <button
                type="button"
                className="text-link"
                onClick={() => onOpenContact(item)}
              >
                Message
              </button>
            </dd>
          </div>

          <div className="meta-row meta-row--muted">
            <dt className="sr-only">Posted</dt>
            <Clock size={14} className="meta-icon" aria-hidden="true" />
            <dd>
              {formatTimestamp(item.createdAt)}
              {item.postedByName ? ` • by ${item.postedByName}` : ''}
            </dd>
          </div>
        </dl>
      </div>

      <div className="notice-card__footer">
        {isClaimed ? (
          <div className="claimed-footer">
            <div className="claimed-banner">
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>
                {item.claimedBy ? `Claimed by ${item.claimedBy}` : 'Returned to owner'}
              </span>
            </div>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => onUnclaim(item)}
              disabled={isBusy}
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>{isBusy ? 'Restoring...' : 'Undo Claim'}</span>
            </button>
          </div>
        ) : (
          <div className="card-actions">
            <button
              type="button"
              className="btn btn--claim"
              onClick={() => onOpenClaim(item)}
              disabled={isBusy}
            >
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>{isBusy ? 'Working...' : 'Claim Item'}</span>
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => onOpenContact(item)}
              title="Send a private message to the poster"
            >
              <Mail size={16} aria-hidden="true" />
              <span>Contact</span>
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => onOpenFlyer?.(item)}
              title="Print a Lost/Found notice flyer with QR code"
              aria-label={`Print flyer for ${item.itemName}`}
            >
              <Printer size={16} aria-hidden="true" />
            </button>
          </div>
        )}

        {isModerator && (
          <div className="moderator-bar">
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => onToggleFlag(item)}
              disabled={isBusy}
            >
              <Flag size={13} aria-hidden="true" />
              <span>{isFlagged ? 'Approve' : 'Flag'}</span>
            </button>
            <button
              type="button"
              className="btn btn--danger-soft btn--sm"
              onClick={() => onDelete(item)}
              disabled={isBusy}
            >
              <Trash2 size={13} aria-hidden="true" />
              <span>Delete</span>
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
