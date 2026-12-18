import { useState } from 'react';
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  ClipboardList,
  Compass,
  List,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
} from 'lucide-react';
import { ITEM_CATEGORIES, resolveImageUrl } from '../api/itemsApi.js';

export function HomeLanding({
  lostItems,
  analytics,
  isStatsLoading,
  onNavigateTab,
  onQuickSearch,
  onSelectCategory,
}) {
  const [heroQuery, setHeroQuery] = useState('');

  const handleHeroSearchSubmit = (event) => {
    event.preventDefault();
    onQuickSearch(heroQuery);
  };

  const recentLost = lostItems.slice(0, 3);
  const categoryCounts = new Map(
    (analytics?.categories || []).map((entry) => [entry.name, entry.count])
  );

  return (
    <div className="home-landing">
      <section className="hero-banner" aria-labelledby="hero-title">
        <div className="hero-banner__content">
          <div className="hero-eyebrow">
            <Compass size={15} aria-hidden="true" />
            <span>Outdoor &amp; Campus Community Bulletin</span>
          </div>

          <h2 id="hero-title" className="hero-title">
            Reuniting lost belongings with their owners, fast.
          </h2>

          <p className="hero-subtitle">
            A real-time digital notice board for parks, campuses, transit hubs, and
            neighborhood centers. Post found or lost items with categories, get
            keyword alerts, contact posters privately, and claim items in one click.
          </p>

          <form className="hero-search" onSubmit={handleHeroSearchSubmit}>
            <div className="hero-search__input-wrap">
              <Search size={18} className="hero-search__icon" aria-hidden="true" />
              <input
                type="search"
                value={heroQuery}
                onChange={(e) => setHeroQuery(e.target.value)}
                placeholder='Search active notices (e.g. "Keys", "Library", "Wallet")...'
                aria-label="Quick search lost items"
              />
            </div>
            <button type="submit" className="btn btn--primary">
              <span>Search Board</span>
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </form>

          <div className="hero-actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => onNavigateTab('lost')}
            >
              <ClipboardList size={17} aria-hidden="true" />
              <span>Browse Lost Board</span>
            </button>

            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => onNavigateTab('report')}
            >
              <Plus size={17} aria-hidden="true" />
              <span>Report Item</span>
            </button>

            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => onNavigateTab('alerts')}
            >
              <Bell size={17} aria-hidden="true" />
              <span>Keyword Alerts</span>
            </button>

            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => onNavigateTab('list')}
            >
              <List size={17} aria-hidden="true" />
              <span>All Notices</span>
            </button>
          </div>
        </div>

        <aside className="hero-stats-card" aria-label="Live notice board summary">
          <div className="hero-stats-card__header">
            <span className="live-dot" aria-hidden="true" />
            <span>Live Board Analytics</span>
          </div>

          <div className="stat-grid stat-grid--three">
            <button
              type="button"
              className="stat-tile"
              onClick={() => onNavigateTab('lost')}
            >
              <span className="stat-tile__value">
                {isStatsLoading ? '—' : analytics?.lostCount ?? lostItems.length}
              </span>
              <span className="stat-tile__label">Active</span>
            </button>

            <button
              type="button"
              className="stat-tile stat-tile--claimed"
              onClick={() => onNavigateTab('claimed')}
            >
              <span className="stat-tile__value">
                {isStatsLoading ? '—' : analytics?.claimedCount ?? 0}
              </span>
              <span className="stat-tile__label">Claimed</span>
            </button>

            <div className="stat-tile stat-tile--rate">
              <span className="stat-tile__value">
                {isStatsLoading ? '—' : `${analytics?.returnRate ?? 0}%`}
              </span>
              <span className="stat-tile__label">Return Rate</span>
            </div>
          </div>

          <div className="hero-preview">
            <div className="hero-preview__heading">
              <span>Browse by Category</span>
            </div>
            <div className="mini-cat-grid">
              {ITEM_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className="mini-cat-btn"
                  onClick={() => onSelectCategory(cat)}
                >
                  <Tag size={12} aria-hidden="true" />
                  <span>{cat}</span>
                  {!isStatsLoading && (
                    <span className="mini-cat-count">{categoryCounts.get(cat) ?? 0}</span>
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="hero-preview">
            <div className="hero-preview__heading">
              <span>Latest Active Notices</span>
              <button
                type="button"
                className="text-link"
                onClick={() => onNavigateTab('lost')}
              >
                View all
              </button>
            </div>

            {isStatsLoading ? (
              <p className="hero-preview__empty">Syncing with Appwrite...</p>
            ) : recentLost.length === 0 ? (
              <p className="hero-preview__empty">
                All posted items have been claimed. Post a new notice anytime.
              </p>
            ) : (
              <ul className="hero-preview__list">
                {recentLost.map((item) => {
                  const thumb = resolveImageUrl(item.imageUrl);
                  return (
                    <li key={item.id} className="hero-preview__item">
                      {thumb ? (
                        <img src={thumb} alt="" className="hero-preview__thumb" />
                      ) : (
                        <div className="hero-preview__thumb hero-preview__thumb--icon">
                          <ClipboardList size={15} aria-hidden="true" />
                        </div>
                      )}
                      <div className="hero-preview__meta">
                        <strong>{item.itemName}</strong>
                        <span>
                          <MapPin size={12} aria-hidden="true" /> {item.locationFound}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>
      </section>

      <section className="features-strip" aria-label="How the notice board works">
        <article className="feature-card">
          <div className="feature-card__icon">
            <Sparkles size={20} aria-hidden="true" />
          </div>
          <h3>1. Post Found or Lost</h3>
          <p>
            Choose Found or Lost, pick a category, add identifying details and an
            optional photo. Contact emails stay privacy-masked.
          </p>
        </article>

        <article className="feature-card">
          <div className="feature-card__icon">
            <Search size={20} aria-hidden="true" />
          </div>
          <h3>2. Search &amp; Subscribe</h3>
          <p>
            Filter by category, date, or keyword in Appwrite—or subscribe to keyword
            alerts to get notified when a matching item appears.
          </p>
        </article>

        <article className="feature-card">
          <div className="feature-card__icon">
            <ShieldCheck size={20} aria-hidden="true" />
          </div>
          <h3>3. Verify, Claim &amp; Export</h3>
          <p>
            Claimers enter verification details, accidental claims can be undone, and
            desk staff can moderate posts or export CSV logs.
          </p>
        </article>
      </section>

      <section className="kiosk-callout">
        <div className="kiosk-callout__text">
          <div className="kiosk-callout__badge">
            <List size={15} aria-hidden="true" />
            <span>Complete Registry</span>
          </div>
          <h3>Need to scan every notice in one view?</h3>
          <p>
            Open All Notices for a clean, searchable table of both active lost items
            and returned items, or review the Claimed History log.
          </p>
        </div>

        <div className="kiosk-callout__actions">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => onNavigateTab('list')}
          >
            <List size={17} aria-hidden="true" />
            <span>View All Notices</span>
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => onNavigateTab('claimed')}
          >
            <CheckCircle2 size={17} aria-hidden="true" />
            <span>View Claimed History</span>
          </button>
        </div>
      </section>
    </div>
  );
}
