import { api } from '../lib/api'
import type {
  NotificationFetchResult,
  PendingNotificationAction,
  TravellerNotification,
} from '../types/notifications'

interface CachedNotificationStore {
  notifications: TravellerNotification[]
  lastFetchedAt: string
}

const cacheKey = (travellerId: string, tripId: string) =>
  `globetrottr_notifications_cache_${travellerId}_${tripId}`
const queueKey = (travellerId: string, tripId: string) =>
  `globetrottr_notifications_queue_${travellerId}_${tripId}`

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

async function executeRemoteAction(
  travellerId: string,
  action: Pick<PendingNotificationAction, 'type' | 'notification_id'>,
): Promise<void> {
  const tid = encodeURIComponent(travellerId)
  if (action.type === 'mark_read' && action.notification_id) {
    await api.patch(`/travellers/${tid}/notifications/${encodeURIComponent(action.notification_id)}/read`)
  } else if (action.type === 'mark_all_read') {
    await api.patch(`/travellers/${tid}/notifications/read-all`)
  } else if (action.type === 'dismiss' && action.notification_id) {
    await api.patch(`/travellers/${tid}/notifications/${encodeURIComponent(action.notification_id)}/dismiss`)
  }
}

export const notificationService = {
  async fetchNotifications(
    travellerId: string,
    tripId: string,
    isOnline = navigator.onLine,
  ): Promise<NotificationFetchResult> {
    const queue = loadQueue(travellerId, tripId)

    if (!isOnline) {
      const cached = loadCache(travellerId, tripId)
      return {
        notifications: cached?.notifications ?? [],
        lastFetchedAt: cached?.lastFetchedAt ?? new Date().toISOString(),
        fromCache: true,
        pendingActions: queue,
      }
    }

    let remote = await api.get<TravellerNotification[]>(
      `/travellers/${encodeURIComponent(travellerId)}/notifications`,
    )
    remote = deduplicateById(remote)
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

  async fetchUnreadCount(travellerId: string): Promise<number> {
    const res = await api.get<{ traveller_id: string; unread_count: number }>(
      `/travellers/${encodeURIComponent(travellerId)}/notifications/unread-count`,
    )
    return res.unread_count
  },

  async markAsRead(
    travellerId: string,
    tripId: string,
    notificationId: string,
    isOnline: boolean,
  ): Promise<{ notifications: TravellerNotification[]; pendingActions: PendingNotificationAction[] }> {
    const cached = loadCache(travellerId, tripId)
    const base = cached?.notifications ?? []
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

    await executeRemoteAction(travellerId, { type: 'mark_read', notification_id: notificationId })
    saveCache(travellerId, tripId, updated, new Date().toISOString())
    return { notifications: updated, pendingActions: loadQueue(travellerId, tripId) }
  },

  async markAllAsRead(
    travellerId: string,
    tripId: string,
    isOnline: boolean,
  ): Promise<{ notifications: TravellerNotification[]; pendingActions: PendingNotificationAction[] }> {
    const cached = loadCache(travellerId, tripId)
    const base = cached?.notifications ?? []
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

    await executeRemoteAction(travellerId, { type: 'mark_all_read' })
    saveCache(travellerId, tripId, updated, new Date().toISOString())
    return { notifications: updated, pendingActions: loadQueue(travellerId, tripId) }
  },

  async dismissNotification(
    travellerId: string,
    tripId: string,
    notificationId: string,
    isOnline: boolean,
  ): Promise<{ notifications: TravellerNotification[]; pendingActions: PendingNotificationAction[] }> {
    const cached = loadCache(travellerId, tripId)
    const base = cached?.notifications ?? []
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

    await executeRemoteAction(travellerId, { type: 'dismiss', notification_id: notificationId })
    saveCache(travellerId, tripId, updated, new Date().toISOString())
    return { notifications: updated, pendingActions: loadQueue(travellerId, tripId) }
  },

  async syncPendingActions(
    travellerId: string,
    tripId: string,
  ): Promise<NotificationFetchResult> {
    const queue = loadQueue(travellerId, tripId)
    const remaining: PendingNotificationAction[] = []

    for (const action of queue) {
      try {
        await executeRemoteAction(travellerId, action)
      } catch (err) {
        remaining.push({
          ...action,
          status: 'failed',
          error: err instanceof Error ? err.message : 'Sync failed',
        })
      }
    }

    saveQueue(travellerId, tripId, remaining)
    return this.fetchNotifications(travellerId, tripId, true)
  },

  async resetMockData(travellerId: string, tripId: string): Promise<NotificationFetchResult> {
    localStorage.removeItem(cacheKey(travellerId, tripId))
    localStorage.removeItem(queueKey(travellerId, tripId))
    return this.fetchNotifications(travellerId, tripId, navigator.onLine)
  },
}
