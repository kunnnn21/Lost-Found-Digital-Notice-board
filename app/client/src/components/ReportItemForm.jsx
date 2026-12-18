import { useEffect, useState } from 'react';
import { Upload } from 'lucide-react';
import { ITEM_CATEGORIES, reportLostItem } from '../api/itemsApi.js';

export function ReportItemForm({ currentUser, sessionToken, onCreated, onCancel }) {
  const [form, setForm] = useState({
    postType: 'Found',
    category: 'Other',
    itemName: '',
    locationFound: '',
    contactEmail: currentUser?.email || '',
    description: '',
  });
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (currentUser?.email && !form.contactEmail) {
      setForm((prev) => ({ ...prev, contactEmail: currentUser.email }));
    }
  }, [currentUser, form.contactEmail]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const resetForm = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setForm({
      postType: 'Found',
      category: 'Other',
      itemName: '',
      locationFound: '',
      contactEmail: currentUser?.email || '',
      description: '',
    });
    setImageFile(null);
    setPreviewUrl(null);
    setFieldErrors({});
    setSubmitError('');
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
        sessionToken,
      });
      resetForm();
      onCreated(item);
    } catch (error) {
      if (error.details) {
        setFieldErrors(error.details);
      }
      setSubmitError(error.message || 'Could not post item. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isLostPost = form.postType === 'Lost';

  return (
    <section className="report-panel" aria-labelledby="report-tab-title">
      <div className="report-panel__header">
        <h2 id="report-tab-title">Report a Lost or Found Item</h2>
        <p className="report-panel__subtitle">
          Post a notice with category, details, and an optional photo so owners and
          finders can connect.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="report-form" noValidate>
        {submitError && (
          <div className="alert alert--error" role="alert">
            {submitError}
          </div>
        )}

        <div className="field-row">
          <div className="field">
            <label>Notice Type</label>
            <div className="segmented">
              <button
                type="button"
                className={form.postType === 'Found' ? 'is-active' : ''}
                onClick={() => setForm((p) => ({ ...p, postType: 'Found' }))}
              >
                I Found This
              </button>
              <button
                type="button"
                className={form.postType === 'Lost' ? 'is-active' : ''}
                onClick={() => setForm((p) => ({ ...p, postType: 'Lost' }))}
              >
                I Lost This
              </button>
            </div>
          </div>

          <div className="field">
            <label htmlFor="category">Category</label>
            <select
              id="category"
              name="category"
              value={form.category}
              onChange={handleFieldChange}
            >
              {ITEM_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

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
          />
          {fieldErrors.itemName && (
            <span className="field-error">{fieldErrors.itemName}</span>
          )}
        </div>

        <div className="field">
          <label htmlFor="locationFound">
            {isLostPost ? 'Last Seen Location' : 'Location Found'}{' '}
            <span className="required">*</span>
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
          <span className="field-hint">
            Displayed masked on the board; users message you via the Contact relay.
          </span>
          {fieldErrors.contactEmail && (
            <span className="field-error">{fieldErrors.contactEmail}</span>
          )}
        </div>

        <div className="field">
          <label htmlFor="description">Description &amp; Identifying Details (Optional)</label>
          <textarea
            id="description"
            name="description"
            rows={3}
            placeholder="Color, brand, stickers, keychain details..."
            value={form.description}
            onChange={handleFieldChange}
            maxLength={500}
          />
          {fieldErrors.description && (
            <span className="field-error">{fieldErrors.description}</span>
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
            onClick={() => {
              resetForm();
              onCancel?.();
            }}
            disabled={isSubmitting}
          >
            Back to Board
          </button>
          <button type="submit" className="btn btn--primary" disabled={isSubmitting}>
            {isSubmitting ? 'Posting Notice...' : 'Post to Board'}
          </button>
        </div>
      </form>
    </section>
  );
}
