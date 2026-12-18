import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Lock,
  Mail,
  MapPin,
  Printer,
  ShieldCheck,
  Tag,
  User,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  contactItemPoster,
  isDirectAppwriteMode,
  loginUser,
  registerUser,
  resolveImageUrl,
  unlockModerator,
} from '../api/itemsApi.js';

function ModalFrame({ title, subtitle, onClose, disabled, children }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !disabled) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, disabled]);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget && !disabled) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-card__header">
          <div>
            <h2>{title}</h2>
            {subtitle && <p className="modal-card__subtitle">{subtitle}</p>}
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={disabled}
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ClaimModal({ item, currentUser, onConfirm, onClose }) {
  const [claimedBy, setClaimedBy] = useState(currentUser?.name || '');
  const [claimerEmail, setClaimerEmail] = useState(currentUser?.email || '');
  const [claimNote, setClaimNote] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!item) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!claimedBy.trim()) {
      setError('Please enter your name to claim this item.');
      return;
    }
    setError('');
    setIsSubmitting(true);
    try {
      await onConfirm(item, {
        claimedBy: claimedBy.trim(),
        claimerEmail: claimerEmail.trim(),
        claimNote: claimNote.trim(),
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Could not claim item.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalFrame
      title={`Claim "${item.itemName}"`}
      subtitle={`Found at ${item.locationFound}. Confirm your details to mark it Claimed.`}
      onClose={onClose}
      disabled={isSubmitting}
    >
      <form onSubmit={handleSubmit} className="report-form">
        {error && (
          <div className="alert alert--error" role="alert">
            {error}
          </div>
        )}

        <div className="field">
          <label htmlFor="claimedBy">
            Your Name <span className="required">*</span>
          </label>
          <input
            id="claimedBy"
            type="text"
            placeholder="e.g., Jordan Taylor"
            value={claimedBy}
            onChange={(e) => setClaimedBy(e.target.value)}
            required
            autoFocus
          />
        </div>

        <div className="field">
          <label htmlFor="claimerEmail">Your Email (Optional)</label>
          <input
            id="claimerEmail"
            type="email"
            placeholder="owner@example.com"
            value={claimerEmail}
            onChange={(e) => setClaimerEmail(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="claimNote">Verification Note (Optional)</label>
          <textarea
            id="claimNote"
            rows={2}
            placeholder="e.g., Has a blue lanyard / picked up from front desk"
            value={claimNote}
            onChange={(e) => setClaimNote(e.target.value)}
            maxLength={300}
          />
        </div>

        <div className="modal-card__actions">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </button>
          <button type="submit" className="btn btn--claim-inline" disabled={isSubmitting}>
            <CheckCircle2 size={16} aria-hidden="true" />
            <span>{isSubmitting ? 'Claiming...' : 'Confirm Claim'}</span>
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

export function ContactModal({ item, currentUser, onSent, onClose }) {
  const [senderEmail, setSenderEmail] = useState(currentUser?.email || '');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [isSending, setIsSending] = useState(false);

  if (!item) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setIsSending(true);
    try {
      const result = await contactItemPoster(item.id, { senderEmail, message });
      onSent(item, result.deliveredMode);
      onClose();
    } catch (err) {
      setError(err.message || 'Could not send message.');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <ModalFrame
      title={`Contact Poster`}
      subtitle={`Send a private message regarding "${item.itemName}" (${item.contactEmailMasked}).`}
      onClose={onClose}
      disabled={isSending}
    >
      <form onSubmit={handleSubmit} className="report-form">
        {error && (
          <div className="alert alert--error" role="alert">
            {error}
          </div>
        )}

        <div className="field">
          <label htmlFor="contactSenderEmail">
            Your Email <span className="required">*</span>
          </label>
          <input
            id="contactSenderEmail"
            type="email"
            placeholder="you@example.com"
            value={senderEmail}
            onChange={(e) => setSenderEmail(e.target.value)}
            required
            autoFocus
          />
        </div>

        <div className="field">
          <label htmlFor="contactMessage">
            Message <span className="required">*</span>
          </label>
          <textarea
            id="contactMessage"
            rows={3}
            placeholder="Describe a detail or arrange a pickup time..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={450}
            required
          />
        </div>

        <div className="modal-card__actions">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={onClose}
            disabled={isSending}
          >
            Cancel
          </button>
          <button type="submit" className="btn btn--primary" disabled={isSending}>
            <Mail size={16} aria-hidden="true" />
            <span>{isSending ? 'Sending...' : 'Send Message'}</span>
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

export function AuthAndDeskModal({
  isOpen,
  currentUser,
  isModerator,
  onUserSignedIn,
  onUserSignedOut,
  onModeratorUnlocked,
  onModeratorLocked,
  onClose,
}) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  if (!isOpen) return null;

  const handleAuthSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setIsBusy(true);
    try {
      const data =
        mode === 'register'
          ? await registerUser({ name, email, password })
          : await loginUser({ email, password });
      onUserSignedIn(data);
      onClose();
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeskSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setIsBusy(true);
    try {
      const data = await unlockModerator(passcode);
      onModeratorUnlocked(data.moderatorToken);
      setPasscode('');
      onClose();
    } catch (err) {
      setError(err.message || 'Invalid desk passcode.');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <ModalFrame
      title="Account & Desk Moderation"
      subtitle="Sign in with Appwrite Auth or unlock Moderator Desk Mode."
      onClose={onClose}
      disabled={isBusy}
    >
      <div className="auth-stack">
        {error && (
          <div className="alert alert--error" role="alert">
            {error}
          </div>
        )}

        <div className="auth-section">
          <div className="auth-section__header">
            <User size={16} aria-hidden="true" />
            <strong>Appwrite Member Account</strong>
          </div>

          {currentUser ? (
            <div className="signed-in-box">
              <div>
                <strong>{currentUser.name}</strong>
                <span>{currentUser.email}</span>
              </div>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={onUserSignedOut}
              >
                Sign Out
              </button>
            </div>
          ) : (
            <form onSubmit={handleAuthSubmit} className="report-form">
              <div className="segmented">
                <button
                  type="button"
                  className={mode === 'login' ? 'is-active' : ''}
                  onClick={() => setMode('login')}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  className={mode === 'register' ? 'is-active' : ''}
                  onClick={() => setMode('register')}
                >
                  Create Account
                </button>
              </div>

              {mode === 'register' && (
                <div className="field">
                  <label htmlFor="authName">Full Name</label>
                  <input
                    id="authName"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Rivera"
                    required
                  />
                </div>
              )}

              <div className="field">
                <label htmlFor="authEmail">Email</label>
                <input
                  id="authEmail"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@campus.edu"
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="authPassword">Password (8+ chars)</label>
                <input
                  id="authPassword"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={8}
                  required
                />
              </div>

              <button type="submit" className="btn btn--primary" disabled={isBusy}>
                {mode === 'register' ? 'Create Appwrite Account' : 'Sign In'}
              </button>
            </form>
          )}
        </div>

        <div className="auth-section">
          <div className="auth-section__header">
            <ShieldCheck size={16} aria-hidden="true" />
            <strong>Manager / Moderation Access</strong>
          </div>

          {isModerator ? (
            <div className="signed-in-box">
              <div>
                <strong>Manager Access Active</strong>
                <span>Delete, Flag/Approve, Archive, and CSV Export enabled</span>
              </div>
              {!isDirectAppwriteMode && (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={onModeratorLocked}
                >
                  Lock
                </button>
              )}
            </div>
          ) : isDirectAppwriteMode ? (
            <p className="muted-copy">
              Only Appwrite users added to the <code>managers</code> team in your
              Appwrite Console can delete, flag, archive, or export notices.
            </p>
          ) : (
            <form onSubmit={handleDeskSubmit} className="inline-form">
              <input
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Server manager passcode"
                aria-label="Manager passcode"
                required
              />
              <button type="submit" className="btn btn--ghost" disabled={isBusy}>
                <Lock size={15} aria-hidden="true" />
                <span>Unlock</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </ModalFrame>
  );
}

export function ImageLightboxModal({ item, onClose }) {
  useEffect(() => {
    if (!item) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  if (!item || !item.imageUrl) return null;
  const imageSrc = resolveImageUrl(item.imageUrl);

  return (
    <div
      className="modal-backdrop lightbox-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Photo of ${item.itemName}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="lightbox-card">
        <button
          type="button"
          className="icon-btn lightbox-close"
          onClick={onClose}
          aria-label="Close full-size image"
        >
          <X size={20} />
        </button>
        <img src={imageSrc} alt={item.itemName} className="lightbox-img" />
        <div className="lightbox-caption">
          <strong>{item.itemName}</strong>
          <span>
            <MapPin size={14} aria-hidden="true" /> {item.locationFound} •{' '}
            {item.category || 'Other'}
          </span>
        </div>
      </div>
    </div>
  );
}

export function PrintableFlyerModal({ item, onClose }) {
  useEffect(() => {
    if (!item) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  if (!item) return null;

  const imageSrc = resolveImageUrl(item.imageUrl);
  const origin =
    typeof window !== 'undefined'
      ? `${window.location.origin}${import.meta.env.BASE_URL || '/'}`
      : 'http://localhost:5173/';
  const itemUrl = `${origin}?q=${encodeURIComponent(item.itemName)}`;
  const postedDate = item.createdAt
    ? new Date(item.createdAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'Today';

  return (
    <div
      className="modal-backdrop flyer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Printable flyer for ${item.itemName}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flyer-dialog">
        <div className="flyer-toolbar no-print">
          <h2>Printable Notice Flyer</h2>
          <div className="flyer-toolbar__actions">
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => window.print()}
            >
              <Printer size={15} aria-hidden="true" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="Close flyer preview"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <article className="flyer-sheet">
          <div className="flyer-banner">
            {item.postType === 'Lost' ? 'LOST ITEM NOTICE' : 'FOUND ITEM NOTICE'}
          </div>

          <div className="flyer-body">
            <h1 className="flyer-title">{item.itemName}</h1>

            <div className="flyer-badges">
              <span>
                <Tag size={14} aria-hidden="true" /> {item.category || 'Other'}
              </span>
              <span>
                <MapPin size={14} aria-hidden="true" /> {item.locationFound}
              </span>
              <span>Posted {postedDate}</span>
            </div>

            {imageSrc && (
              <div className="flyer-photo">
                <img src={imageSrc} alt={item.itemName} />
              </div>
            )}

            {item.description && (
              <p className="flyer-desc">{item.description}</p>
            )}

            <div className="flyer-footer">
              <div className="flyer-contact">
                <strong>Think this belongs to you or have information?</strong>
                <p>
                  Scan the QR code to open this notice online, contact the poster (
                  {item.contactEmailMasked || item.contactEmail}), or claim it on the
                  Digital Notice Board.
                </p>
              </div>
              <div className="flyer-qr">
                <QRCodeSVG value={itemUrl} size={96} includeMargin={false} />
                <span>Scan to View &amp; Claim</span>
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
