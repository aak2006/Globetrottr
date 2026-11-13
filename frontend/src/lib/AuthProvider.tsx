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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(load)

  const signIn = (u: User) => {
    setUser(u)
    try {
      localStorage.setItem(KEY, JSON.stringify(u))
    } catch {
      /* storage unavailable: session lasts until refresh */
    }
  }

  const signOut = () => {
    setUser(null)
    try {
      localStorage.removeItem(KEY)
    } catch {
      /* storage unavailable */
    }
  }

  return <AuthContext.Provider value={{ user, signIn, signOut }}>{children}</AuthContext.Provider>
}