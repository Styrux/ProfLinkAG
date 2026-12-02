import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'

import { getSupabaseClient } from '../lib/supabase'
import type { AppUser } from '../types/auth'
import type { UserRole } from '../types/auth'

type AuthContextValue = {
  user: AppUser | null
  isAuthenticated: boolean
  isLoading: boolean
  authError: string | null
  signIn: (studentId: string, password: string) => Promise<UserRole>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  isAuthenticated: false,
  isLoading: true,
  authError: null,
  signIn: async () => {
    throw new Error('Authentication provider is unavailable.')
  },
  signOut: async () => {
    throw new Error('Authentication provider is unavailable.')
  },
})

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [authError, setAuthError] = useState<string | null>(null)

  useEffect(() => {
    let subscription: { unsubscribe: () => void } | undefined
    void Promise.resolve()
      .then(() => {
        const supabase = getSupabaseClient()
        subscription = supabase.auth.onAuthStateChange((_event, nextSession) => {
          setSession(nextSession)
          setIsLoading(false)
        }).data.subscription
        return supabase.auth.getSession()
      })
      .then(({ data: sessionData, error }) => {
        if (error) throw error
        setSession(sessionData.session)
      })
      .catch(error => {
        setSession(null)
        setAuthError(error instanceof Error ? error.message : 'Could not restore your session.')
      })
      .finally(() => setIsLoading(false))

    return () => subscription?.unsubscribe()
  }, [])

  const role = session?.user.app_metadata.role
  const user =
    role === 'admin' || role === 'user'
      ? { id: session.user.id, email: session.user.email ?? '', role }
      : null

  async function signIn(studentId: string, password: string): Promise<UserRole> {
    const { data, error } = await getSupabaseClient().auth.signInWithPassword({
      email: `${studentId.toLowerCase()}@proflink.app`,
      password,
    })
    if (error) throw error

    const signedInRole = data.user.app_metadata.role
    if (signedInRole !== 'admin' && signedInRole !== 'user') {
      await getSupabaseClient().auth.signOut()
      throw new Error('This account does not have an authorized ProfLink role.')
    }

    setSession(data.session)
    return signedInRole
  }

  async function signOut() {
    const { error } = await getSupabaseClient().auth.signOut()
    if (error) throw error
    setSession(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: user !== null,
        isLoading,
        authError,
        signIn,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
