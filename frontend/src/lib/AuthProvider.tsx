import { useState } from 'react'
import type { ReactNode } from 'react'
import { AuthContext } from './authContext'
import type { User } from './authContext'

const KEY = 'globetrottr_user'

function load(): User | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as User) : null
  } catch {
    return null
  }
}

function clearTravellerCaches() {
  try {
    localStorage.removeItem('globetrottr_current_trip')
    localStorage.removeItem('globetrottr_traveller_id')
  } catch {
    /* ignore storage errors */
  }
  try {
    const keysToRemove: string[] = []
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const k = sessionStorage.key(i)
      if (
        k &&
        (k.startsWith('globetrottr_traveller_preferences') ||
          k.startsWith('globetrottr_pending_comfort') ||
          k.startsWith('globetrottr_traveller_selection_') ||
          k.startsWith('globetrottr_notifications_'))
      ) {
        keysToRemove.push(k)
      }
    }
    keysToRemove.forEach((k) => sessionStorage.removeItem(k))
  } catch {
    /* ignore storage errors */
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(load)

  const signIn = (u: User) => {
    if (user && user.email !== u.email) {
      clearTravellerCaches()
    }
    setUser(u)
    try {
      localStorage.setItem(KEY, JSON.stringify(u))
    } catch {
      /* storage unavailable: session lasts until refresh */
    }
  }

  const signOut = () => {
    setUser(null)
    clearTravellerCaches()
    try {
      localStorage.removeItem(KEY)
    } catch {
      /* storage unavailable */
    }
  }

  return <AuthContext.Provider value={{ user, signIn, signOut }}>{children}</AuthContext.Provider>
}