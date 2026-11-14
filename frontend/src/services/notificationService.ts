import {
  DEFAULT_TRAVELLER_ID,
  DEFAULT_TRIP_ID,
  initialMockNotifications,
} from '../mocks/notificationsMockData'
import type {
  NotificationFetchResult,
  PendingNotificationAction,
  TravellerNotification,
} from '../types/notifications'

/**
 * Planned FastAPI Notification Endpoints (awaiting backend implementation):
 * - GET    /travellers/{traveller_id}/notifications
 * - GET    /travellers/{traveller_id}/notifications/unread-count
 * - POST   /trips/{trip_id}/notifications (company-side only)
 * - PATCH  /notifications/{notification_id}/read
 * - PATCH  /travellers/{traveller_id}/notifications/read-all
 * - PATCH  /notifications/{notification_id}/dismiss
 * - Sync:  Pending whether offline read-status changes use POST /sync or a dedicated endpoint.
 */

interface CachedNotificationStore {
  notifications: TravellerNotification[]
  lastFetchedAt: string
}

const cacheKey = (travellerId: string, tripId: string) =>
  `globetrottr_notifications_cache_${travellerId}_${tripId}`
const queueKey = (travellerId: string, tripId: string) =>
  `globetrottr_notifications_queue_${travellerId}_${tripId}`
const remoteMockKey = (travellerId: string, tripId: string) =>
  `globetrottr_notifications_remote_mock_${travellerId}_${tripId}`

const delay = (ms = 180) => new Promise((resolve) => setTimeout(resolve, ms))

function deduplicateById(items: TravellerNotification[]): TravellerNotification[] {
  const seen = new Map<string, TravellerNotification>()
  for (const item of items) {
    seen.set(item.notification_id, item)
  }
  return Array.from(seen.values())
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (raw) return JSON.parse(raw) as T
  } catch (err) {
    console.warn(`Failed to read ${key} from localStorage:`, err)
  }
  return fallback
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch (err) {
    console.warn(`Failed to write ${key} to localStorage:`, err)
  }
}

function loadRemoteMock(travellerId: string, tripId: string): TravellerNotification[] {
  const existing = readJson<TravellerNotification[] | null>(remoteMockKey(travellerId, tripId), null)
  if (existing) return deduplicateById(existing)
  const seeded = initialMockNotifications.map((n) => ({
    ...n,
    traveller_id: travellerId || DEFAULT_TRAVELLER_ID,
    trip_id: tripId || DEFAULT_TRIP_ID,
  }))
  writeJson(remoteMockKey(travellerId, tripId), seeded)
  return seeded
}

function saveRemoteMock(
  travellerId: string,
  tripId: string,
  notifications: TravellerNotification[],
): void {
  writeJson(remoteMockKey(travellerId, tripId), deduplicateById(notifications))
}

function loadCache(travellerId: string, tripId: string): CachedNotificationStore | null {
  return readJson<CachedNotificationStore | null>(cacheKey(travellerId, tripId), null)
}

function saveCache(
  travellerId: string,
  tripId: string,
  notifications: TravellerNotification[],
  lastFetchedAt: string,
): void {
  writeJson(cacheKey(travellerId, tripId), {
    notifications: deduplicateById(notifications),
    lastFetchedAt,
  })
}

function loadQueue(travellerId: string, tripId: string): PendingNotificationAction[] {
  return readJson<PendingNotificationAction[]>(queueKey(travellerId, tripId), [])
}

function saveQueue(
  travellerId: string,
  tripId: string,
  queue: PendingNotificationAction[],
): void {
  writeJson(queueKey(travellerId, tripId), queue)
}

function applyActionLocally(
  notifications: TravellerNotification[],
  action: Pick<PendingNotificationAction, 'type' | 'notification_id'>,
): TravellerNotification[] {
  if (action.type === 'mark_read' && action.notification_id) {
    return notifications.map((n) =>
      n.notification_id === action.notification_id ? { ...n, is_read: true } : n,
    )
  }
  if (action.type === 'mark_all_read') {
    return notifications.map((n) => (n.is_dismissed ? n : { ...n, is_read: true }))
  }
  if (action.type === 'dismiss' && action.notification_id) {
    return notifications.map((n) =>
      n.notification_id === action.notification_id ? { ...n, is_dismissed: true } : n,
    )
  }
  return notifications
}

export const notificationService = {
  async fetchNotifications(
    travellerId = DEFAULT_TRAVELLER_ID,
    tripId = DEFAULT_TRIP_ID,
    isOnline = navigator.onLine,
  ): Promise<NotificationFetchResult> {
    const queue = loadQueue(travellerId, tripId)

    if (!isOnline) {
      const cached = loadCache(travellerId, tripId)
      if (cached) {
        return {
          notifications: cached.notifications,
          lastFetchedAt: cached.lastFetchedAt,
          fromCache: true,
          pendingActions: queue,
        }
      }
      // Fallback to initial seed if user goes offline before first fetch
      const now = new Date().toISOString()
      const seeded = loadRemoteMock(travellerId, tripId)
      saveCache(travellerId, tripId, seeded, now)
      return {
        notifications: seeded,
        lastFetchedAt: now,
        fromCache: true,
        pendingActions: queue,
      }
    }

    await delay(180)
    let remote = loadRemoteMock(travellerId, tripId)
    // Apply any pending local actions on top so UI never regresses before sync completes
    for (const action of queue) {
      remote = applyActionLocally(remote, action)
    }

    const now = new Date().toISOString()
    saveCache(travellerId, tripId, remote, now)

    return {
      notifications: remote,
      lastFetchedAt: now,
      fromCache: false,
      pendingActions: queue,
    }
  },

  async markAsRead(
    travellerId: string,
    tripId: string,
    notificationId: string,
    isOnline: boolean,
  ): Promise<{ notifications: TravellerNotification[]; pendingActions: PendingNotificationAction[] }> {
    const cached = loadCache(travellerId, tripId)
    const base = cached?.notifications ?? loadRemoteMock(travellerId, tripId)
    const updated = applyActionLocally(base, { type: 'mark_read', notification_id: notificationId })
    const timestamp = cached?.lastFetchedAt ?? new Date().toISOString()

    if (!isOnline) {
      const queue = loadQueue(travellerId, tripId)
      const alreadyQueued = queue.some(
        (q) => q.type === 'mark_read' && q.notification_id === notificationId,
      )
      const nextQueue: PendingNotificationAction[] = alreadyQueued
        ? queue
        : [
            ...queue,
            {
              id: `ACT_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              type: 'mark_read',
              notification_id: notificationId,
              queued_at: new Date().toISOString(),
              status: 'pending',
            },
          ]
      saveCache(travellerId, tripId, updated, timestamp)
      saveQueue(travellerId, tripId, nextQueue)
      return { notifications: updated, pendingActions: nextQueue }
    }

    await delay(120)
    const remote = applyActionLocally(loadRemoteMock(travellerId, tripId), {
      type: 'mark_read',
      notification_id: notificationId,
    })
    saveRemoteMock(travellerId, tripId, remote)
    saveCache(travellerId, tripId, remote, new Date().toISOString())
    return { notifications: remote, pendingActions: loadQueue(travellerId, tripId) }
  },

  async markAllAsRead(
    travellerId: string,
    tripId: string,
    isOnline: boolean,
  ): Promise<{ notifications: TravellerNotification[]; pendingActions: PendingNotificationAction[] }> {
    const cached = loadCache(travellerId, tripId)
    const base = cached?.notifications ?? loadRemoteMock(travellerId, tripId)
    const updated = applyActionLocally(base, { type: 'mark_all_read' })
    const timestamp = cached?.lastFetchedAt ?? new Date().toISOString()

    if (!isOnline) {
      const queue = loadQueue(travellerId, tripId)
      const nextQueue: PendingNotificationAction[] = [
        ...queue.filter((q) => q.type !== 'mark_all_read'),
        {
          id: `ACT_${Date.now()}_ALL`,
          type: 'mark_all_read',
          queued_at: new Date().toISOString(),
          status: 'pending',
        },
      ]
      saveCache(travellerId, tripId, updated, timestamp)
      saveQueue(travellerId, tripId, nextQueue)
      return { notifications: updated, pendingActions: nextQueue }
    }

    await delay(140)
    const remote = applyActionLocally(loadRemoteMock(travellerId, tripId), { type: 'mark_all_read' })
    saveRemoteMock(travellerId, tripId, remote)
    saveCache(travellerId, tripId, remote, new Date().toISOString())
    return { notifications: remote, pendingActions: loadQueue(travellerId, tripId) }
  },

  async dismissNotification(
    travellerId: string,
    tripId: string,
    notificationId: string,
    isOnline: boolean,
  ): Promise<{ notifications: TravellerNotification[]; pendingActions: PendingNotificationAction[] }> {
    const cached = loadCache(travellerId, tripId)
    const base = cached?.notifications ?? loadRemoteMock(travellerId, tripId)
    const updated = applyActionLocally(base, { type: 'dismiss', notification_id: notificationId })
    const timestamp = cached?.lastFetchedAt ?? new Date().toISOString()

    if (!isOnline) {
      const queue = loadQueue(travellerId, tripId)
      const alreadyQueued = queue.some(
        (q) => q.type === 'dismiss' && q.notification_id === notificationId,
      )
      const nextQueue: PendingNotificationAction[] = alreadyQueued
        ? queue
        : [
            ...queue,
            {
              id: `ACT_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              type: 'dismiss',
              notification_id: notificationId,
              queued_at: new Date().toISOString(),
              status: 'pending',
            },
          ]
      saveCache(travellerId, tripId, updated, timestamp)
      saveQueue(travellerId, tripId, nextQueue)
      return { notifications: updated, pendingActions: nextQueue }
    }

    await delay(120)
    const remote = applyActionLocally(loadRemoteMock(travellerId, tripId), {
      type: 'dismiss',
      notification_id: notificationId,
    })
    saveRemoteMock(travellerId, tripId, remote)
    saveCache(travellerId, tripId, remote, new Date().toISOString())
    return { notifications: remote, pendingActions: loadQueue(travellerId, tripId) }
  },

  async syncPendingActions(
    travellerId: string,
    tripId: string,
  ): Promise<NotificationFetchResult> {
    await delay(200)
    const queue = loadQueue(travellerId, tripId)
    let remote = loadRemoteMock(travellerId, tripId)

    for (const action of queue) {
      remote = applyActionLocally(remote, action)
    }

    const now = new Date().toISOString()
    saveRemoteMock(travellerId, tripId, remote)
    saveCache(travellerId, tripId, remote, now)
    saveQueue(travellerId, tripId, [])

    return {
      notifications: remote,
      lastFetchedAt: now,
      fromCache: false,
      pendingActions: [],
    }
  },

  async resetMockData(travellerId: string, tripId: string): Promise<NotificationFetchResult> {
    localStorage.removeItem(remoteMockKey(travellerId, tripId))
    localStorage.removeItem(cacheKey(travellerId, tripId))
    localStorage.removeItem(queueKey(travellerId, tripId))
    return this.fetchNotifications(travellerId, tripId, navigator.onLine)
  },
}
