import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ClipboardList,
  Home,
  LayoutGrid,
  List,
  Monitor,
  Moon,
  Plus,
  PlusCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  Sun,
  User,
  X,
} from 'lucide-react';
import {
  ITEM_CATEGORIES,
  claimLostItem,
  deleteItem,
  fetchActivityLogs,
  fetchAlerts,
  fetchAnalytics,
  fetchCurrentUser,
  fetchHealth,
  fetchItems,
  logoutUser,
  moderateItem,
  subscribeToUpdates,
  unclaimLostItem,
} from './api/itemsApi.js';
import {
  AuthAndDeskModal,
  ClaimModal,
  ContactModal,
  ImageLightboxModal,
  PrintableFlyerModal,
} from './components/ActionModals.jsx';
import { AlertsAndActivityTab } from './components/AlertsAndActivityTab.jsx';
import { HomeLanding } from './components/HomeLanding.jsx';
import { ItemCard } from './components/ItemCard.jsx';
import { ItemListView } from './components/ItemListView.jsx';
import { KioskView } from './components/KioskView.jsx';
import { ReportItemForm } from './components/ReportItemForm.jsx';

const THEME_STORAGE_KEY = 'lf-theme';
const SESSION_STORAGE_KEY = 'lf-appwrite-session';
const MODERATOR_STORAGE_KEY = 'lf-moderator-token';

const TABS = {
  HOME: 'home',
  LOST: 'lost',
  CLAIMED: 'claimed',
  LIST: 'list',
  ALERTS: 'alerts',
  REPORT: 'report',
};

function getInitialTheme() {
  const saved = localStorage.getItem(THEME_STORAGE_KEY);
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function getInitialQueryParam() {
  if (typeof window === 'undefined') return '';
  return new URLSearchParams(window.location.search).get('q')?.trim() || '';
}

export default function App() {
  const initialQuery = getInitialQueryParam();
  const [theme, setTheme] = useState(getInitialTheme);
  const [activeTab, setActiveTab] = useState(initialQuery ? TABS.LOST : TABS.HOME);
  const [isKioskMode, setIsKioskMode] = useState(false);

  const [sessionToken, setSessionToken] = useState(
    () => localStorage.getItem(SESSION_STORAGE_KEY) || ''
  );
  const [moderatorToken, setModeratorToken] = useState(
    () => localStorage.getItem(MODERATOR_STORAGE_KEY) || ''
  );
  const [currentUser, setCurrentUser] = useState(null);
  const [isModerator, setIsModerator] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  const [items, setItems] = useState([]);
  const [homeLostItems, setHomeLostItems] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [isStatsLoading, setIsStatsLoading] = useState(true);

  const [alerts, setAlerts] = useState([]);
  const [activityLogs, setActivityLogs] = useState([]);

  const [searchInput, setSearchInput] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [postTypeFilter, setPostTypeFilter] = useState('All');
  const [dateRangeFilter, setDateRangeFilter] = useState('all');
  const [listStatusFilter, setListStatusFilter] = useState('All');
  const [viewMode, setViewMode] = useState('grid');

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [missingEnvKeys, setMissingEnvKeys] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [claimTarget, setClaimTarget] = useState(null);
  const [contactTarget, setContactTarget] = useState(null);
  const [lightboxTarget, setLightboxTarget] = useState(null);
  const [flyerTarget, setFlyerTarget] = useState(null);

  const [toast, setToast] = useState('');
  const toastTimerRef = useRef(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const showToast = useCallback((message) => {
    setToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(''), 3500);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    fetchHealth(controller.signal)
      .then((health) => {
        if (!health.appwriteConfigured) {
          setMissingEnvKeys(health.missingAppwriteKeys || []);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!sessionToken && !moderatorToken) {
      setCurrentUser(null);
      setIsModerator(false);
      return;
    }
    fetchCurrentUser(sessionToken, moderatorToken)
      .then((data) => {
        setCurrentUser(data.user || null);
        setIsModerator(Boolean(data.isModerator));
        if (!data.user && sessionToken) {
          localStorage.removeItem(SESSION_STORAGE_KEY);
          setSessionToken('');
        }
        if (!data.isModerator && moderatorToken) {
          localStorage.removeItem(MODERATOR_STORAGE_KEY);
          setModeratorToken('');
        }
      })
      .catch(() => {});
  }, [sessionToken, moderatorToken]);

  const loadOverviewStats = useCallback(async (signal) => {
    setIsStatsLoading(true);
    try {
      const [lostData, analyticsData] = await Promise.all([
        fetchItems({ status: 'Lost', signal }),
        fetchAnalytics(signal),
      ]);
      setHomeLostItems(lostData.items || []);
      setAnalytics(analyticsData);
    } catch (err) {
      if (err.name === 'AbortError') return;
      if (err.missingAppwriteKeys?.length) {
        setMissingEnvKeys(err.missingAppwriteKeys);
      }
    } finally {
      if (!signal?.aborted) {
        setIsStatsLoading(false);
      }
    }
  }, []);

  const loadAlertsAndLogs = useCallback(async (signal) => {
    try {
      const [alertsData, logsData] = await Promise.all([
        fetchAlerts(signal),
        fetchActivityLogs(signal),
      ]);
      setAlerts(alertsData.alerts || []);
      setActivityLogs(logsData.logs || []);
    } catch {
      // Ignore transient/abort errors
    }
  }, []);

  const currentStatus =
    activeTab === TABS.LIST
      ? listStatusFilter
      : activeTab === TABS.CLAIMED
        ? 'Claimed'
        : 'Lost';

  const loadItems = useCallback(
    async (query, status, signal) => {
      setIsLoading(true);
      setError('');
      try {
        const data = await fetchItems({
          query,
          status,
          category: categoryFilter,
          postType: postTypeFilter,
          dateRange: dateRangeFilter,
          includeFlagged: isModerator,
          moderatorToken,
          signal,
        });
        setItems(data.items || []);
      } catch (err) {
        if (err.name === 'AbortError') return;
        if (err.missingAppwriteKeys?.length) {
          setMissingEnvKeys(err.missingAppwriteKeys);
        }
        setError(err.message || 'Failed to load items.');
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [categoryFilter, postTypeFilter, dateRangeFilter, isModerator, moderatorToken]
  );

  useEffect(() => {
    if (activeTab !== TABS.HOME && !isKioskMode) return undefined;
    const controller = new AbortController();
    loadOverviewStats(controller.signal);
    return () => controller.abort();
  }, [activeTab, isKioskMode, loadOverviewStats]);

  useEffect(() => {
    if (activeTab !== TABS.ALERTS) return undefined;
    const controller = new AbortController();
    loadAlertsAndLogs(controller.signal);
    return () => controller.abort();
  }, [activeTab, loadAlertsAndLogs]);

  useEffect(() => {
    if (
      activeTab !== TABS.LOST &&
      activeTab !== TABS.CLAIMED &&
      activeTab !== TABS.LIST
    ) {
      return undefined;
    }
    const controller = new AbortController();
    loadItems(debouncedQuery, currentStatus, controller.signal);
    return () => controller.abort();
  }, [activeTab, debouncedQuery, currentStatus, loadItems]);

  // Real-time sync across open tabs and Zen Mode (SSE or Appwrite WebSockets)
  useEffect(() => {
    const syncActiveView = () => {
      if (activeTab === TABS.HOME || isKioskMode) {
        loadOverviewStats();
      }
      if (
        activeTab === TABS.LOST ||
        activeTab === TABS.CLAIMED ||
        activeTab === TABS.LIST
      ) {
        loadItems(debouncedQuery, currentStatus);
      }
      if (activeTab === TABS.ALERTS) {
        loadAlertsAndLogs();
      }
    };

    return subscribeToUpdates(syncActiveView);
  }, [
    activeTab,
    isKioskMode,
    debouncedQuery,
    currentStatus,
    loadOverviewStats,
    loadItems,
    loadAlertsAndLogs,
  ]);

  const handleTabChange = (nextTab) => {
    setActiveTab(nextTab);
    setError('');
  };

  const handleQuickSearch = (queryText) => {
    const trimmed = queryText.trim();
    setSearchInput(trimmed);
    setDebouncedQuery(trimmed);
    setCategoryFilter('All');
    setActiveTab(TABS.LOST);
  };

  const handleSelectCategoryFromHome = (category) => {
    setCategoryFilter(category);
    setSearchInput('');
    setDebouncedQuery('');
    setActiveTab(TABS.LOST);
  };

  const handleOpenKiosk = () => {
    setIsKioskMode(true);
    document.documentElement.requestFullscreen?.().catch(() => {});
  };

  const handleExitKiosk = useCallback(() => {
    setIsKioskMode(false);
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handleItemCreated = (newItem) => {
    setSearchInput('');
    setDebouncedQuery('');
    setCategoryFilter('All');
    setPostTypeFilter('All');
    setDateRangeFilter('all');
    setActiveTab(TABS.LOST);
    setItems((prev) => [newItem, ...prev.filter((i) => i.id !== newItem.id)]);
    showToast(`Posted "${newItem.itemName}" to the Lost Board.`);
  };

  const handleConfirmClaim = async (item, claimDetails) => {
    setBusyId(item.id);
    try {
      await claimLostItem(item.id, claimDetails);
      setItems((prev) => prev.filter((existing) => existing.id !== item.id));
      showToast(`"${item.itemName}" marked as Claimed and moved to Claimed Items.`);
    } finally {
      setBusyId(null);
    }
  };

  const handleUnclaim = async (item) => {
    setBusyId(item.id);
    setError('');
    try {
      await unclaimLostItem(item.id);
      setItems((prev) => prev.filter((existing) => existing.id !== item.id));
      showToast(`Restored "${item.itemName}" back to the Lost Board.`);
    } catch (err) {
      setError(err.message || 'Could not undo claim.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleFlag = async (item) => {
    const nextStatus = item.moderationStatus === 'flagged' ? 'approved' : 'flagged';
    setBusyId(item.id);
    try {
      const { item: updated } = await moderateItem(item.id, nextStatus, moderatorToken);
      setItems((prev) => prev.map((existing) => (existing.id === updated.id ? updated : existing)));
      showToast(
        nextStatus === 'flagged'
          ? `Flagged "${item.itemName}" (hidden from public view).`
          : `Approved "${item.itemName}" for public view.`
      );
    } catch (err) {
      setError(err.message || 'Could not update moderation status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item) => {
    setBusyId(item.id);
    try {
      await deleteItem(item.id, moderatorToken);
      setItems((prev) => prev.filter((existing) => existing.id !== item.id));
      showToast(`Deleted "${item.itemName}".`);
    } catch (err) {
      setError(err.message || 'Could not delete item.');
    } finally {
      setBusyId(null);
    }
  };

  if (isKioskMode) {
    return (
      <>
        <KioskView
          items={homeLostItems}
          isLoading={isStatsLoading}
          theme={theme}
          onToggleTheme={toggleTheme}
          onRefresh={() => loadOverviewStats()}
          onOpenLightbox={(target) => setLightboxTarget(target)}
          onExit={handleExitKiosk}
        />
        <ImageLightboxModal
          item={lightboxTarget}
          onClose={() => setLightboxTarget(null)}
        />
      </>
    );
  }

  return (
    <div className="page-shell">
      <header className="topbar">
        <div className="topbar__inner">
          <button
            type="button"
            className="brand brand--clickable"
            onClick={() => handleTabChange(TABS.HOME)}
          >
            <div className="brand__badge" aria-hidden="true">
              <ClipboardList size={22} />
            </div>
            <div>
              <h1>Lost &amp; Found Notice Board</h1>
              <p>Community bulletin for missing &amp; found belongings</p>
            </div>
          </button>

          <div className="topbar__actions">
            <button
              type="button"
              className={`btn btn--ghost ${isModerator ? 'btn--desk-active' : ''}`}
              onClick={() => setIsAuthModalOpen(true)}
              title="Sign in or unlock Moderator Desk Mode"
            >
              {isModerator ? (
                <ShieldCheck size={17} aria-hidden="true" />
              ) : (
                <User size={17} aria-hidden="true" />
              )}
              <span className="hide-xs">
                {isModerator
                  ? 'Desk Mode'
                  : currentUser
                    ? currentUser.name.split(' ')[0]
                    : 'Sign In'}
              </span>
            </button>

            <button
              type="button"
              className="btn btn--ghost"
              onClick={handleOpenKiosk}
              title="Open distraction-free Zen Mode"
            >
              <Monitor size={17} aria-hidden="true" />
              <span className="hide-xs">Zen Mode</span>
            </button>

            <button
              type="button"
              className="btn btn--ghost theme-toggle"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {theme === 'dark' ? (
                <Sun size={18} aria-hidden="true" />
              ) : (
                <Moon size={18} aria-hidden="true" />
              )}
              <span className="hide-xs">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>

            <button
              type="button"
              className="btn btn--primary"
              onClick={() => handleTabChange(TABS.REPORT)}
            >
              <Plus size={18} aria-hidden="true" />
              <span>Report Item</span>
            </button>
          </div>
        </div>

        <nav className="tab-nav" aria-label="Notice board sections">
          <div className="tab-bar" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === TABS.HOME}
              className={`tab-btn ${activeTab === TABS.HOME ? 'tab-btn--active' : ''}`}
              onClick={() => handleTabChange(TABS.HOME)}
            >
              <Home size={16} aria-hidden="true" />
              <span>Home</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === TABS.LOST}
              className={`tab-btn ${activeTab === TABS.LOST ? 'tab-btn--active' : ''}`}
              onClick={() => handleTabChange(TABS.LOST)}
            >
              <ClipboardList size={16} aria-hidden="true" />
              <span>Lost Board</span>
              {activeTab === TABS.LOST && !isLoading && (
                <span className="tab-badge">{items.length}</span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === TABS.CLAIMED}
              className={`tab-btn ${activeTab === TABS.CLAIMED ? 'tab-btn--active' : ''}`}
              onClick={() => handleTabChange(TABS.CLAIMED)}
            >
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>Claimed Items</span>
              {activeTab === TABS.CLAIMED && !isLoading && (
                <span className="tab-badge">{items.length}</span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === TABS.LIST}
              className={`tab-btn ${activeTab === TABS.LIST ? 'tab-btn--active' : ''}`}
              onClick={() => handleTabChange(TABS.LIST)}
            >
              <List size={16} aria-hidden="true" />
              <span>Direct List</span>
              {activeTab === TABS.LIST && !isLoading && (
                <span className="tab-badge">{items.length}</span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === TABS.ALERTS}
              className={`tab-btn ${activeTab === TABS.ALERTS ? 'tab-btn--active' : ''}`}
              onClick={() => handleTabChange(TABS.ALERTS)}
            >
              <Bell size={16} aria-hidden="true" />
              <span>Alerts &amp; Desk</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === TABS.REPORT}
              className={`tab-btn ${activeTab === TABS.REPORT ? 'tab-btn--active' : ''}`}
              onClick={() => handleTabChange(TABS.REPORT)}
            >
              <PlusCircle size={16} aria-hidden="true" />
              <span>Report Item</span>
            </button>
          </div>
        </nav>
      </header>

      <main className="main-content">
        {missingEnvKeys.length > 0 && (
          <div className="alert alert--warning" role="status">
            <AlertTriangle size={18} aria-hidden="true" />
            <div>
              <strong>Appwrite setup required:</strong> Configure{' '}
              <code>{missingEnvKeys.join(', ')}</code> in <code>server/.env</code> and
              run <code>npm run setup:appwrite</code>.
            </div>
          </div>
        )}

        {activeTab === TABS.HOME ? (
          <HomeLanding
            lostItems={homeLostItems}
            analytics={analytics}
            isStatsLoading={isStatsLoading}
            onNavigateTab={handleTabChange}
            onQuickSearch={handleQuickSearch}
            onSelectCategory={handleSelectCategoryFromHome}
            onOpenKiosk={handleOpenKiosk}
          />
        ) : activeTab === TABS.ALERTS ? (
          <AlertsAndActivityTab
            alerts={alerts}
            logs={activityLogs}
            currentUser={currentUser}
            isModerator={isModerator}
            moderatorToken={moderatorToken}
            onAlertsChanged={() => loadAlertsAndLogs()}
            onOpenAuthModal={() => setIsAuthModalOpen(true)}
            onNotify={showToast}
          />
        ) : activeTab === TABS.REPORT ? (
          <ReportItemForm
            currentUser={currentUser}
            sessionToken={sessionToken}
            onCreated={handleItemCreated}
            onCancel={() => handleTabChange(TABS.LOST)}
          />
        ) : (
          <>
            <section className="board-controls" aria-label="Search and filters">
              <div className="search-box">
                <Search size={18} className="search-box__icon" aria-hidden="true" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder={
                    activeTab === TABS.LIST
                      ? 'Search all items (Lost & Claimed)...'
                      : activeTab === TABS.CLAIMED
                        ? 'Search claimed items (e.g. "Keys", "Library")...'
                        : 'Search lost items (e.g. "Keys", "Library")...'
                  }
                  aria-label="Search items"
                />
                {searchInput && (
                  <button
                    type="button"
                    className="search-box__clear"
                    onClick={() => setSearchInput('')}
                    aria-label="Clear search"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              <div className="board-stats">
                {activeTab === TABS.LIST && (
                  <select
                    value={listStatusFilter}
                    onChange={(e) => setListStatusFilter(e.target.value)}
                    aria-label="Filter by status"
                    className="filter-select"
                  >
                    <option value="All">All Statuses</option>
                    <option value="Lost">Lost Only</option>
                    <option value="Claimed">Claimed Only</option>
                  </select>
                )}

                <select
                  value={postTypeFilter}
                  onChange={(e) => setPostTypeFilter(e.target.value)}
                  aria-label="Filter by notice type"
                  className="filter-select"
                >
                  <option value="All">All Notices</option>
                  <option value="Found">Found Items</option>
                  <option value="Lost">Lost Reports</option>
                </select>

                <select
                  value={dateRangeFilter}
                  onChange={(e) => setDateRangeFilter(e.target.value)}
                  aria-label="Filter by date"
                  className="filter-select"
                >
                  <option value="all">Any Time</option>
                  <option value="today">Today</option>
                  <option value="week">This Week</option>
                </select>

                <span className="count-chip">
                  {isLoading
                    ? 'Loading...'
                    : `${items.length} ${items.length === 1 ? 'item' : 'items'}`}
                </span>

                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => loadItems(debouncedQuery, currentStatus)}
                  disabled={isLoading}
                >
                  <RefreshCw
                    size={14}
                    className={isLoading ? 'spin' : ''}
                    aria-hidden="true"
                  />
                  <span>Refresh</span>
                </button>

                {activeTab !== TABS.LIST && (
                  <div className="view-toggle" role="group" aria-label="Layout view">
                    <button
                      type="button"
                      className={`view-toggle__btn ${viewMode === 'grid' ? 'is-active' : ''}`}
                      onClick={() => setViewMode('grid')}
                      title="Card grid view"
                      aria-label="Card grid view"
                    >
                      <LayoutGrid size={15} />
                    </button>
                    <button
                      type="button"
                      className={`view-toggle__btn ${viewMode === 'list' ? 'is-active' : ''}`}
                      onClick={() => setViewMode('list')}
                      title="Direct list view"
                      aria-label="Direct list view"
                    >
                      <List size={15} />
                    </button>
                  </div>
                )}
              </div>
            </section>

            <div className="category-pills" role="group" aria-label="Category filter">
              {['All', ...ITEM_CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`pill-btn ${categoryFilter === cat ? 'pill-btn--active' : ''}`}
                  onClick={() => setCategoryFilter(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            {error && (
              <div className="alert alert--error" role="alert">
                {error}
              </div>
            )}

            {isLoading ? (
              <section className="board-grid" aria-label="Loading items">
                {[1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="notice-card notice-card--skeleton"
                    aria-hidden="true"
                  >
                    <div className="skeleton-media" />
                    <div className="skeleton-line skeleton-line--title" />
                    <div className="skeleton-line" />
                    <div className="skeleton-line skeleton-line--short" />
                  </div>
                ))}
              </section>
            ) : items.length === 0 ? (
              <section className="empty-state">
                {activeTab === TABS.CLAIMED ? (
                  <CheckCircle2 size={40} aria-hidden="true" />
                ) : (
                  <ClipboardList size={40} aria-hidden="true" />
                )}
                <h2>
                  {debouncedQuery || categoryFilter !== 'All' || postTypeFilter !== 'All'
                    ? 'No matching notices found'
                    : activeTab === TABS.CLAIMED
                      ? 'No claimed items yet'
                      : 'The notice board is clear!'}
                </h2>
                <p>
                  {debouncedQuery || categoryFilter !== 'All' || postTypeFilter !== 'All'
                    ? 'Try clearing your search or category/date filters.'
                    : activeTab === TABS.CLAIMED
                      ? 'Items marked as Claimed from the Lost Board will appear here.'
                      : 'No unclaimed lost items are currently posted. Use the Report Item tab to post one.'}
                </p>
                {debouncedQuery || categoryFilter !== 'All' || postTypeFilter !== 'All' ? (
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => {
                      setSearchInput('');
                      setCategoryFilter('All');
                      setPostTypeFilter('All');
                      setDateRangeFilter('all');
                    }}
                  >
                    Reset Filters
                  </button>
                ) : activeTab === TABS.LOST ? (
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() => handleTabChange(TABS.REPORT)}
                  >
                    <Plus size={18} aria-hidden="true" />
                    <span>Report an Item</span>
                  </button>
                ) : null}
              </section>
            ) : activeTab === TABS.LIST || viewMode === 'list' ? (
              <ItemListView
                items={items}
                isModerator={isModerator}
                onOpenClaim={(target) => setClaimTarget(target)}
                onUnclaim={handleUnclaim}
                onOpenContact={(target) => setContactTarget(target)}
                onOpenLightbox={(target) => setLightboxTarget(target)}
                onOpenFlyer={(target) => setFlyerTarget(target)}
                onToggleFlag={handleToggleFlag}
                onDelete={handleDelete}
                busyId={busyId}
              />
            ) : (
              <section
                className="board-grid"
                aria-label={
                  activeTab === TABS.CLAIMED
                    ? 'Claimed items history'
                    : 'Lost items notice board'
                }
              >
                {items.map((item) => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    isModerator={isModerator}
                    onOpenClaim={(target) => setClaimTarget(target)}
                    onUnclaim={handleUnclaim}
                    onOpenContact={(target) => setContactTarget(target)}
                    onOpenLightbox={(target) => setLightboxTarget(target)}
                    onOpenFlyer={(target) => setFlyerTarget(target)}
                    onToggleFlag={handleToggleFlag}
                    onDelete={handleDelete}
                    busyId={busyId}
                  />
                ))}
              </section>
            )}
          </>
        )}
      </main>

      <ClaimModal
        item={claimTarget}
        currentUser={currentUser}
        onConfirm={handleConfirmClaim}
        onClose={() => setClaimTarget(null)}
      />

      <ContactModal
        item={contactTarget}
        currentUser={currentUser}
        onSent={(item, mode) =>
          showToast(
            mode === 'smtp'
              ? `Email sent to poster of "${item.itemName}".`
              : `Message logged for poster of "${item.itemName}" (see Alerts & Desk).`
          )
        }
        onClose={() => setContactTarget(null)}
      />

      <AuthAndDeskModal
        isOpen={isAuthModalOpen}
        currentUser={currentUser}
        isModerator={isModerator}
        onUserSignedIn={({ user, sessionToken: token }) => {
          localStorage.setItem(SESSION_STORAGE_KEY, token);
          setSessionToken(token);
          setCurrentUser(user);
          showToast(`Signed in as ${user.name}.`);
        }}
        onUserSignedOut={() => {
          logoutUser().catch(() => {});
          localStorage.removeItem(SESSION_STORAGE_KEY);
          setSessionToken('');
          setCurrentUser(null);
          showToast('Signed out.');
        }}
        onModeratorUnlocked={(token) => {
          localStorage.setItem(MODERATOR_STORAGE_KEY, token);
          setModeratorToken(token);
          setIsModerator(true);
          showToast('Moderator Desk Mode unlocked.');
        }}
        onModeratorLocked={() => {
          localStorage.removeItem(MODERATOR_STORAGE_KEY);
          setModeratorToken('');
          setIsModerator(false);
          showToast('Moderator Desk Mode locked.');
        }}
        onClose={() => setIsAuthModalOpen(false)}
      />

      <ImageLightboxModal
        item={lightboxTarget}
        onClose={() => setLightboxTarget(null)}
      />

      <PrintableFlyerModal
        item={flyerTarget}
        onClose={() => setFlyerTarget(null)}
      />

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
