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

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault()
    if (!broadcastTitle.trim() || !broadcastMessage.trim()) return
    onBroadcastAlert(broadcastTitle.trim(), broadcastMessage.trim())
    setBroadcastTitle('')
    setBroadcastMessage('')
    setShowBroadcastForm(false)
  }

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-7 shadow-sm space-y-5">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <span className="text-xl">🔔</span>
          <h3 className="text-lg font-bold text-slate-900">
            Divergence Activity Log & Alerts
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
        <form onSubmit={handleSend} className="rounded-2xl bg-slate-50 p-4 border border-slate-200 space-y-3">
          <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            Broadcast Advisory to Subgroup Leaders
          </h4>
          <Input
            placeholder="Alert title (e.g. Weather Shift / Transit Congestion)"
            value={broadcastTitle}
            onChange={(e) => setBroadcastTitle(e.target.value)}
            className="text-xs"
          />
          <Input
            placeholder="Detailed instructions for leaders..."
            value={broadcastMessage}
            onChange={(e) => setBroadcastMessage(e.target.value)}
            className="text-xs"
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
        {notifications.map((notif) => {
          const isWarning = notif.priority === 'warning'
          const isImportant = notif.priority === 'important'

          return (
            <div
              key={notif.id}
              className={`rounded-2xl p-4 border transition-all text-xs ${
                isWarning
                  ? 'border-red-300 bg-red-50 text-red-950'
                  : isImportant
                  ? 'border-amber-200 bg-amber-50/70 text-amber-950'
                  : 'border-slate-100 bg-slate-50/70 text-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-1.5 font-bold">
                  <span>{isWarning ? '⚠️' : isImportant ? '⏱️' : 'ℹ️'}</span>
                  <span className="text-sm">{notif.title}</span>
                </div>
                <span className="text-[10px] text-slate-400 font-mono font-medium">
                  {notif.timestamp}
                </span>
              </div>
              <p className="leading-relaxed pl-5 text-slate-600">{notif.message}</p>
            </div>
          )
        })}
      </div>
    </div>
  )
}
