import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertBanner, Badge, Button, Spinner } from '../../components/ui'
import { useNotificationPolling } from '../../hooks/useNotificationPolling'
import { useOnlineStatus } from '../../hooks/useOnlineStatus'
import { useAuth } from '../../lib/authContext'
import { munnarTrip } from '../../mocks/munnar'
import { DEFAULT_TRAVELLER_ID, DEFAULT_TRIP_ID } from '../../mocks/notificationsMockData'
import { notificationService } from '../../services/notificationService'
import type {
  NotificationCategory,
  NotificationPriority,
  PendingNotificationAction,
  TravellerNotification,
} from '../../types/notifications'
import NotificationDetailsModal from './notifications/NotificationDetailsModal'
import NotificationFeed from './notifications/NotificationFeed'
import NotificationFilters, {
  type ReadStatusFilter,
  type SortOrder,
} from './notifications/NotificationFilters'
import NotificationSummary from './notifications/NotificationSummary'
import PinnedAnnouncements from './notifications/PinnedAnnouncements'
import { formatNotificationTime } from './notifications/notificationHelpers'

const POLL_INTERVAL_MS = 30_000

export default function GroupUpdates() {
  const { user } = useAuth()
  const isOnline = useOnlineStatus()
  const travellerId = user?.email ? `TRV_${user.email}` : DEFAULT_TRAVELLER_ID
  const tripId = DEFAULT_TRIP_ID

  const [notifications, setNotifications] = useState<TravellerNotification[]>([])
  const [pendingActions, setPendingActions] = useState<PendingNotificationAction[]>([])
  const [lastFetchedAt, setLastFetchedAt] = useState<string | null>(null)
  const [fromCache, setFromCache] = useState(false)

  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isSyncing, setIsSyncing] = useState(false)
  const [errorState, setErrorState] = useState<{
    message: string
    retryType?: 'load' | 'sync' | 'mark_all_read' | { type: 'mark_read' | 'dismiss'; id: string }
  } | null>(null)

  const [selectedNotificationId, setSelectedNotificationId] = useState<string | null>(null)

  // Filters
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<'all' | NotificationCategory>('all')
  const [readStatus, setReadStatus] = useState<ReadStatusFilter>('all')
  const [priority, setPriority] = useState<'all' | NotificationPriority>('all')
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest')

  const loadNotifications = useCallback(
    async (silent = false) => {
      if (!silent) setIsRefreshing(true)
      try {
        const result = await notificationService.fetchNotifications(
          travellerId,
          tripId,
          navigator.onLine,
        )
        setNotifications(result.notifications)
        setLastFetchedAt(result.lastFetchedAt)
        setFromCache(result.fromCache)
        setPendingActions(result.pendingActions)
        setErrorState(null)
      } catch (err) {
        setErrorState({
          message: err instanceof Error ? err.message : 'Unable to load notifications.',
          retryType: 'load',
        })
      } finally {
        setIsLoading(false)
        setIsRefreshing(false)
      }
    },
    [travellerId, tripId],
  )

  const handleSyncPending = useCallback(async () => {
    if (!navigator.onLine) return
    setIsSyncing(true)
    try {
      const synced = await notificationService.syncPendingActions(travellerId, tripId)
      setNotifications(synced.notifications)
      setLastFetchedAt(synced.lastFetchedAt)
      setFromCache(false)
      setPendingActions(synced.pendingActions)
      setErrorState(null)
    } catch (err) {
      setErrorState({
        message:
          err instanceof Error
            ? err.message
            : 'Failed to synchronise queued notification updates.',
        retryType: 'sync',
      })
    } finally {
      setIsSyncing(false)
    }
  }, [travellerId, tripId])

  // Initial load
  useEffect(() => {
    let cancelled = false
    notificationService
      .fetchNotifications(travellerId, tripId, navigator.onLine)
      .then((result) => {
        if (cancelled) return
        setNotifications(result.notifications)
        setLastFetchedAt(result.lastFetchedAt)
        setFromCache(result.fromCache)
        setPendingActions(result.pendingActions)
        setErrorState(null)
      })
      .catch((err) => {
        if (cancelled) return
        setErrorState({
          message: err instanceof Error ? err.message : 'Unable to load notifications.',
          retryType: 'load',
        })
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [travellerId, tripId])

  // Auto-sync when connectivity returns and queued actions exist
  const wasOnlineRef = useRef(isOnline)
  useEffect(() => {
    const cameBackOnline = !wasOnlineRef.current && isOnline
    wasOnlineRef.current = isOnline
    if (cameBackOnline && pendingActions.length > 0) {
      void handleSyncPending()
    }
  }, [isOnline, pendingActions.length, handleSyncPending])

  // Periodic polling when online & tab visible
  const { isPollingActive } = useNotificationPolling({
    enabled: true,
    intervalMs: POLL_INTERVAL_MS,
    onPoll: () => loadNotifications(true),
  })

  const handleMarkAsRead = async (notificationId: string) => {
    const previous = notifications
    setNotifications((prev) =>
      prev.map((n) => (n.notification_id === notificationId ? { ...n, is_read: true } : n)),
    )
    try {
      const result = await notificationService.markAsRead(
        travellerId,
        tripId,
        notificationId,
        isOnline,
      )
      setNotifications(result.notifications)
      setPendingActions(result.pendingActions)
      setErrorState(null)
    } catch (err) {
      setNotifications(previous)
      setErrorState({
        message: err instanceof Error ? err.message : 'Failed to mark notification as read.',
        retryType: { type: 'mark_read', id: notificationId },
      })
    }
  }

  const handleMarkAllAsRead = async () => {
    const previous = notifications
    setNotifications((prev) => prev.map((n) => (n.is_dismissed ? n : { ...n, is_read: true })))
    try {
      const result = await notificationService.markAllAsRead(travellerId, tripId, isOnline)
      setNotifications(result.notifications)
      setPendingActions(result.pendingActions)
      setErrorState(null)
    } catch (err) {
      setNotifications(previous)
      setErrorState({
        message: err instanceof Error ? err.message : 'Failed to mark all notifications as read.',
        retryType: 'mark_all_read',
      })
    }
  }

  const handleDismiss = async (notificationId: string) => {
    const previous = notifications
    setNotifications((prev) =>
      prev.map((n) => (n.notification_id === notificationId ? { ...n, is_dismissed: true } : n)),
    )
    try {
      const result = await notificationService.dismissNotification(
        travellerId,
        tripId,
        notificationId,
        isOnline,
      )
      setNotifications(result.notifications)
      setPendingActions(result.pendingActions)
      setErrorState(null)
    } catch (err) {
      setNotifications(previous)
      setErrorState({
        message: err instanceof Error ? err.message : 'Failed to dismiss notification.',
        retryType: { type: 'dismiss', id: notificationId },
      })
    }
  }

  const handleResetDemo = async () => {
    setIsRefreshing(true)
    const result = await notificationService.resetMockData(travellerId, tripId)
    setNotifications(result.notifications)
    setLastFetchedAt(result.lastFetchedAt)
    setFromCache(result.fromCache)
    setPendingActions(result.pendingActions)
    setErrorState(null)
    setIsRefreshing(false)
  }

  const activeNotifications = useMemo(
    () => notifications.filter((n) => !n.is_dismissed),
    [notifications],
  )
  const unreadCount = useMemo(
    () => activeNotifications.filter((n) => !n.is_read).length,
    [activeNotifications],
  )

  const filteredNotifications = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = activeNotifications.filter((n) => {
      if (category !== 'all' && n.category !== category) return false
      if (readStatus === 'unread' && n.is_read) return false
      if (readStatus === 'read' && !n.is_read) return false
      if (priority !== 'all' && n.priority !== priority) return false
      if (!q) return true
      return (
        n.title.toLowerCase().includes(q) ||
        n.message.toLowerCase().includes(q) ||
        (n.sender_name?.toLowerCase().includes(q) ?? false)
      )
    })

    return [...filtered].sort((a, b) => {
      const ta = new Date(a.created_at).getTime()
      const tb = new Date(b.created_at).getTime()
      return sortOrder === 'newest' ? tb - ta : ta - tb
    })
  }, [activeNotifications, search, category, readStatus, priority, sortOrder])

  const hasActiveFilters =
    search.trim() !== '' ||
    category !== 'all' ||
    readStatus !== 'all' ||
    priority !== 'all'

  const clearFilters = () => {
    setSearch('')
    setCategory('all')
    setReadStatus('all')
    setPriority('all')
  }

  const selectedNotification = selectedNotificationId
    ? activeNotifications.find((n) => n.notification_id === selectedNotificationId) ?? null
    : null

  return (
    <div className="space-y-8">
      <nav className="flex items-center gap-2 text-xs font-medium text-ink/60">
        <Link to="/" className="transition-colors hover:text-sage">
          Home
        </Link>
        <span>/</span>
        <Link to="/traveller/dashboard" className="hover:text-sage transition-colors">Traveller</Link>
        <span>/</span>
        <span className="font-semibold text-sage">Group Updates &amp; Notifications</span>
      </nav>

      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-navy/10 pb-6">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-sage">
              {munnarTrip.title} · {munnarTrip.destination}
            </span>
            <Badge variant={isOnline ? (isPollingActive ? 'success' : 'info') : 'warning'}>
              {!isOnline
                ? 'Offline Cache'
                : isPollingActive
                  ? 'Live Polling Active'
                  : 'Polling Paused'}
            </Badge>
          </div>

          <div className="flex items-center gap-3">
            <h1 className="font-display text-4xl font-bold text-navy">
              Group Updates &amp; Notifications
            </h1>
            <div
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-navy/15 bg-white text-navy shadow-sm"
              aria-label={`${unreadCount} unread notifications`}
            >
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-flame px-1 text-[11px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </div>
          </div>

          <p className="text-sm text-ink/70">
            Stay connected with your group and never miss an important trip update.
          </p>
          {lastFetchedAt && (
            <p className="text-xs text-ink/55">
              Last updated: {formatNotificationTime(lastFetchedAt)}
              {fromCache ? ' (cached locally)' : ''}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {unreadCount > 0 && (
            <Button variant="secondary" size="sm" onClick={handleMarkAllAsRead}>
              Mark all as read ({unreadCount})
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadNotifications(false)}
            disabled={isRefreshing || !isOnline}
          >
            {isRefreshing ? 'Refreshing...' : 'Refresh'}
          </Button>
          <Button variant="ghost" size="sm" onClick={handleResetDemo}>
            Reset Mock Data
          </Button>
        </div>
      </header>

      {!isOnline && (
        <AlertBanner variant="warning" title="Offline Mode — Showing Cached Notifications">
          <div className="space-y-1 text-sm">
            <p>
              You are currently offline. Displayed notifications may be outdated
              {lastFetchedAt ? ` (last synced ${formatNotificationTime(lastFetchedAt)})` : ''}.
            </p>
            {pendingActions.length > 0 && (
              <p className="font-semibold">
                {pendingActions.length} read/dismiss{' '}
                {pendingActions.length === 1 ? 'change is' : 'changes are'} queued locally and will
                synchronise when you reconnect.
              </p>
            )}
          </div>
        </AlertBanner>
      )}

      {isOnline && pendingActions.length > 0 && (
        <AlertBanner variant="info" title="Pending Synchronisation">
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <span>
              {pendingActions.length} offline notification{' '}
              {pendingActions.length === 1 ? 'update is' : 'updates are'} waiting to sync.
            </span>
            <Button size="sm" variant="outline" onClick={handleSyncPending} disabled={isSyncing}>
              {isSyncing ? 'Syncing...' : 'Sync Now'}
            </Button>
          </div>
        </AlertBanner>
      )}

      {errorState && (
        <AlertBanner variant="error" title="Action Could Not Be Completed">
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <span>{errorState.message}</span>
            {errorState.retryType && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  const r = errorState.retryType
                  if (r === 'load') void loadNotifications(false)
                  else if (r === 'sync') void handleSyncPending()
                  else if (r === 'mark_all_read') void handleMarkAllAsRead()
                  else if (r && r.type === 'mark_read') void handleMarkAsRead(r.id)
                  else if (r && r.type === 'dismiss') void handleDismiss(r.id)
                }}
              >
                Retry
              </Button>
            )}
          </div>
        </AlertBanner>
      )}

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <Spinner size="lg" />
          <p className="mt-3 text-sm text-ink/60">Loading group updates &amp; notifications...</p>
        </div>
      ) : (
        <>
          <NotificationSummary notifications={notifications} />

          <PinnedAnnouncements
            notifications={notifications}
            onOpenDetails={(n) => setSelectedNotificationId(n.notification_id)}
            onMarkAsRead={handleMarkAsRead}
          />

          <section aria-label="Notification feed" className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-sage">
                  All trip communications
                </p>
                <h2 className="font-display text-2xl font-bold text-navy">Notification Feed</h2>
              </div>
              <p className="text-xs text-ink/60">
                Showing {filteredNotifications.length} of {activeNotifications.length} notifications
              </p>
            </div>

            <NotificationFilters
              search={search}
              category={category}
              readStatus={readStatus}
              priority={priority}
              sortOrder={sortOrder}
              hasActiveFilters={hasActiveFilters}
              onSearchChange={setSearch}
              onCategoryChange={setCategory}
              onReadStatusChange={setReadStatus}
              onPriorityChange={setPriority}
              onSortOrderChange={setSortOrder}
              onClearFilters={clearFilters}
            />

            <NotificationFeed
              notifications={filteredNotifications}
              totalActiveCount={activeNotifications.length}
              hasActiveFilters={hasActiveFilters}
              onClearFilters={clearFilters}
              onOpenDetails={(n) => setSelectedNotificationId(n.notification_id)}
              onMarkAsRead={handleMarkAsRead}
              onDismiss={handleDismiss}
            />
          </section>
        </>
      )}

      <NotificationDetailsModal
        notification={selectedNotification}
        onClose={() => setSelectedNotificationId(null)}
        onMarkAsRead={handleMarkAsRead}
        onDismiss={handleDismiss}
      />
    </div>
  )
}
