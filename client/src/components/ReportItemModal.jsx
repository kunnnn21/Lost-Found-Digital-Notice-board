import { useEffect, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { reportLostItem } from '../api/itemsApi.js';

const INITIAL_FORM = {
  itemName: '',
  locationFound: '',
  contactEmail: '',
};

export function ReportItemModal({ isOpen, onClose, onCreated }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  if (!isOpen) return null;

  const resetAndClose = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setForm(INITIAL_FORM);
    setImageFile(null);
    setPreviewUrl(null);
    setFieldErrors({});
    setSubmitError('');
    onClose();
  };

  const handleFieldChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0] || null;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (!file) {
      setImageFile(null);
      setPreviewUrl(null);
      return;
    }
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setSubmitError('');
  };

  const handleRemoveImage = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setImageFile(null);
    setPreviewUrl(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError('');
    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const { item } = await reportLostItem({
        ...form,
        imageFile,
      });
      onCreated(item);
      resetAndClose();
    } catch (error) {
      if (error.details) {
        setFieldErrors(error.details);
      }
      setSubmitError(error.message || 'Could not post item. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) {
          resetAndClose();
        }
      }}
    >
      <div className="modal-card">
        <div className="modal-card__header">
          <div>
            <h2 id="report-modal-title">Report a Found / Lost Item</h2>
            <p className="modal-card__subtitle">
              Pin a notice so the owner can find and claim their item.
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={resetAndClose}
            disabled={isSubmitting}
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="report-form" noValidate>
          {submitError && (
            <div className="alert alert--error" role="alert">
              {submitError}
            </div>
          )}

          <div className="field">
            <label htmlFor="itemName">
              Item Name <span className="required">*</span>
            </label>
            <input
              id="itemName"
              name="itemName"
              type="text"
              placeholder="e.g., Silver House Keys, Blue Hydro Flask"
              value={form.itemName}
              onChange={handleFieldChange}
              maxLength={120}
              required
              autoFocus
            />
            {fieldErrors.itemName && (
              <span className="field-error">{fieldErrors.itemName}</span>
            )}
          </div>

          <div className="field">
            <label htmlFor="locationFound">
              Location Found <span className="required">*</span>
            </label>
            <input
              id="locationFound"
              name="locationFound"
              type="text"
              placeholder="e.g., Main Library 2nd Floor, Cafeteria"
              value={form.locationFound}
              onChange={handleFieldChange}
              maxLength={160}
              required
            />
            {fieldErrors.locationFound && (
              <span className="field-error">{fieldErrors.locationFound}</span>
            )}
          </div>

          <div className="field">
            <label htmlFor="contactEmail">
              Contact Email <span className="required">*</span>
            </label>
            <input
              id="contactEmail"
              name="contactEmail"
              type="email"
              placeholder="finder@example.com"
              value={form.contactEmail}
              onChange={handleFieldChange}
              required
            />
            {fieldErrors.contactEmail && (
              <span className="field-error">{fieldErrors.contactEmail}</span>
            )}
          </div>

          <div className="field">
            <label htmlFor="image">Image (Optional)</label>
            {previewUrl ? (
              <div className="image-preview">
                <img src={previewUrl} alt="Selected preview" />
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={handleRemoveImage}
                  disabled={isSubmitting}
                >
                  Remove photo
                </button>
              </div>
            ) : (
              <label htmlFor="image" className="file-dropzone">
                <Upload size={20} aria-hidden="true" />
                <span>Choose an image (JPG, PNG, WEBP, GIF — max 5 MB)</span>
                <input
                  id="image"
                  name="image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            )}
          </div>

          <div className="modal-card__actions">
            <button
              type="button"
              className="btn btn--ghost"
              onClick={resetAndClose}
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={isSubmitting}>
              {isSubmitting ? 'Posting Notice...' : 'Post to Board'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
