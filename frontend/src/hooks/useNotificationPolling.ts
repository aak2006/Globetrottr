import { useEffect, useRef, useState } from 'react'
import { useOnlineStatus } from './useOnlineStatus'

interface UseNotificationPollingOptions {
  enabled?: boolean
  intervalMs?: number
  onPoll: () => void | Promise<void>
}

export function useNotificationPolling({
  enabled = true,
  intervalMs = 30_000,
  onPoll,
}: UseNotificationPollingOptions) {
  const isOnline = useOnlineStatus()
  const [isVisible, setIsVisible] = useState(
    () => typeof document === 'undefined' || document.visibilityState === 'visible',
  )
  const onPollRef = useRef(onPoll)

  useEffect(() => {
    onPollRef.current = onPoll
  }, [onPoll])

  useEffect(() => {
    const handleVisibility = () => {
      setIsVisible(document.visibilityState === 'visible')
    }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [])

  const isPollingActive = enabled && isOnline && isVisible

  useEffect(() => {
    if (!isPollingActive) return
    const timer = window.setInterval(() => {
      void onPollRef.current()
    }, intervalMs)
    return () => window.clearInterval(timer)
  }, [isPollingActive, intervalMs])

  return {
    isOnline,
    isVisible,
    isPollingActive,
  }
}
