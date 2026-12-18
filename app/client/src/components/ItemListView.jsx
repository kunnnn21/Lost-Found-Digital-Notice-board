import {
  CheckCircle2,
  Flag,
  ImageOff,
  Mail,
  MapPin,
  Printer,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { resolveImageUrl } from '../api/itemsApi.js';

function formatShortDate(isoString) {
  if (!isoString) return 'Just now';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Recently';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

function getAgeDays(isoString) {
  if (!isoString) return 0;
  const created = new Date(isoString).getTime();
  if (Number.isNaN(created)) return 0;
  return Math.floor((Date.now() - created) / (1000 * 60 * 60 * 24));
}

export function ItemListView({
  items,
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
  return (
    <section className="list-table-wrap" aria-label="Items direct list view">
      <table className="list-table">
        <thead>
          <tr>
            <th>Item</th>
            <th>Status</th>
            <th>Category</th>
            <th>Location</th>
            <th>Contact</th>
            <th>Posted</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const imageSrc = resolveImageUrl(item.imageUrl);
            const isClaimed = item.status === 'Claimed';
            const isFlagged = item.moderationStatus === 'flagged';
            const isStale = !isClaimed && getAgeDays(item.createdAt) >= 30;
            const isBusy = busyId === item.id;

            return (
              <tr
                key={item.id}
                className={`${isFlagged ? 'list-row--flagged' : ''} ${
                  isStale ? 'list-row--stale' : ''
                }`}
              >
                <td data-label="Item" className="list-cell-item">
                  {imageSrc ? (
                    <button
                      type="button"
                      className="list-thumb-btn"
                      onClick={() => onOpenLightbox?.(item)}
                      aria-label={`View photo of ${item.itemName}`}
                    >
                      <img src={imageSrc} alt="" className="list-thumb" loading="lazy" />
                    </button>
                  ) : (
                    <div className="list-thumb list-thumb--empty" aria-hidden="true">
                      <ImageOff size={16} />
                    </div>
                  )}
                  <div className="list-item-info">
                    <strong>{item.itemName}</strong>
                    {item.description && <span>{item.description}</span>}
                    {isClaimed && item.claimedBy && (
                      <span className="list-claimed-note">Claimed by {item.claimedBy}</span>
                    )}
                  </div>
                </td>

                <td data-label="Status">
                  <div className="list-badges">
                    <span className={`list-pill ${isClaimed ? 'list-pill--claimed' : 'list-pill--lost'}`}>
                      {item.status}
                    </span>
                    <span className="list-pill list-pill--type">
                      {item.postType === 'Lost' ? 'Lost' : 'Found'}
                    </span>
                    {isStale && <span className="list-pill list-pill--stale">30d+</span>}
                    {isFlagged && <span className="list-pill list-pill--flagged">Flagged</span>}
                  </div>
                </td>

                <td data-label="Category">{item.category || 'Other'}</td>

                <td data-label="Location">
                  <span className="list-inline-icon">
                    <MapPin size={14} aria-hidden="true" />
                    <span>{item.locationFound}</span>
                  </span>
                </td>

                <td data-label="Contact">
                  <div className="list-contact">
                    <span>{item.contactEmailMasked || item.contactEmail}</span>
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => onOpenContact?.(item)}
                    >
                      Message
                    </button>
                  </div>
                </td>

                <td data-label="Posted" className="list-cell-date">
                  {formatShortDate(item.createdAt)}
                </td>

                <td data-label="Actions">
                  <div className="list-actions">
                    {isClaimed ? (
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => onUnclaim?.(item)}
                        disabled={isBusy}
                        title="Undo claim and restore to Lost Board"
                      >
                        <RotateCcw size={13} aria-hidden="true" />
                        <span>Undo</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="btn btn--claim-inline btn--sm"
                          onClick={() => onOpenClaim?.(item)}
                          disabled={isBusy}
                        >
                          <CheckCircle2 size={13} aria-hidden="true" />
                          <span>Claim</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() => onOpenContact?.(item)}
                          aria-label={`Contact poster for ${item.itemName}`}
                          title="Contact poster"
                        >
                          <Mail size={13} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() => onOpenFlyer?.(item)}
                          aria-label={`Print flyer for ${item.itemName}`}
                          title="Print flyer"
                        >
                          <Printer size={13} aria-hidden="true" />
                        </button>
                      </>
                    )}

                    {isModerator && (
                      <>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() => onToggleFlag?.(item)}
                          disabled={isBusy}
                          title={isFlagged ? 'Approve' : 'Flag'}
                          aria-label={isFlagged ? 'Approve notice' : 'Flag notice'}
                        >
                          <Flag size={13} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="btn btn--danger-soft btn--sm"
                          onClick={() => onDelete?.(item)}
                          disabled={isBusy}
                          title="Delete notice"
                          aria-label="Delete notice"
                        >
                          <Trash2 size={13} aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
