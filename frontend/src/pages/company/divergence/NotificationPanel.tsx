import { useState } from 'react'
import { Button, Input } from '../../../components/ui'
import type { DivergenceNotification } from '../../../types/divergence'

interface NotificationPanelProps {
  notifications: DivergenceNotification[]
  onBroadcastAlert: (title: string, message: string) => void
}

export default function NotificationPanel({
  notifications,
  onBroadcastAlert,
}: NotificationPanelProps) {
  const [showBroadcastForm, setShowBroadcastForm] = useState(false)
  const [broadcastTitle, setBroadcastTitle] = useState('')
  const [broadcastMessage, setBroadcastMessage] = useState('')
  const [showAll, setShowAll] = useState(false)
  const VISIBLE = 4
  const visibleNotifications = showAll ? notifications : notifications.slice(0, VISIBLE)

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault()
    if (!broadcastTitle.trim() || !broadcastMessage.trim()) return
    onBroadcastAlert(broadcastTitle.trim(), broadcastMessage.trim())
    setBroadcastTitle('')
    setBroadcastMessage('')
    setShowBroadcastForm(false)
  }

  return (
    <div className="rounded-xl border border-navy/10 bg-white p-6 sm:p-7 shadow-xs space-y-5">
      <div className="flex items-center justify-between border-b border-navy/10 pb-3">
        <div className="flex items-center gap-2">
          <span className="text-xl">🔔</span>
          <h3 className="text-lg font-bold text-navy">
            Alerts
          </h3>
        </div>

        <Button
          size="sm"
          variant="outline"
          onClick={() => setShowBroadcastForm(!showBroadcastForm)}
          className="text-xs font-semibold"
        >
          {showBroadcastForm ? 'Cancel' : '+ Broadcast Alert'}
        </Button>
      </div>

      {/* Broadcast Form */}
      {showBroadcastForm && (
        <form onSubmit={handleSend} className="rounded-xl bg-cream p-4 border border-navy/10 space-y-3">
          <h4 className="text-xs font-bold text-navy uppercase tracking-wider">
            Broadcast Advisory to Subgroup Leaders
          </h4>
          <Input
            placeholder="Alert title (e.g. Weather Shift / Transit Congestion)"
            value={broadcastTitle}
            onChange={(e) => setBroadcastTitle(e.target.value)}
            className="text-xs bg-white"
          />
          <Input
            placeholder="Detailed instructions for leaders..."
            value={broadcastMessage}
            onChange={(e) => setBroadcastMessage(e.target.value)}
            className="text-xs bg-white"
          />
          <div className="flex justify-end gap-2 pt-1">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setShowBroadcastForm(false)}
              type="button"
              className="text-xs"
            >
              Cancel
            </Button>
            <Button size="sm" variant="primary" type="submit" className="text-xs font-bold">
              Send Alert 📢
            </Button>
          </div>
        </form>
      )}

      {/* Notification Stream */}
      <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
        {visibleNotifications.map((notif) => {
          const isWarning = notif.priority === 'warning'
          const isImportant = notif.priority === 'important'

          return (
            <div
              key={notif.id}
              className={`rounded-xl p-4 border transition-all text-xs ${
                isWarning
                  ? 'border-flame/30 bg-flame/5 text-navy'
                  : isImportant
                  ? 'border-sun-dark/40 bg-sun/30 text-navy'
                  : 'border-navy/10 bg-cream/40 text-ink/80'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-1.5 font-bold">
                  <span>{isWarning ? '⚠️' : isImportant ? '⏱️' : 'ℹ️'}</span>
                  <span className="text-sm text-navy">{notif.title}</span>
                </div>
                <span className="text-[10px] text-ink/50 font-mono font-medium">
                  {notif.timestamp}
                </span>
              </div>
              <p className="leading-relaxed pl-5 text-ink/70">{notif.message}</p>
            </div>
          )
        })}
      </div>

      {notifications.length > VISIBLE && (
        <button
          type="button"
          onClick={() => setShowAll(!showAll)}
          className="text-xs font-semibold text-sage hover:text-sage-dark hover:underline"
        >
          {showAll ? 'Show fewer' : `Show all ${notifications.length} alerts`}
        </button>
      )}
    </div>
  )
}
