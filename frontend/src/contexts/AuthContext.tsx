import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'

import { getAuthApiErrorMessage } from '../features/auth/authApi'
import { getSupabaseClient } from '../lib/supabase'
import type { AppUser } from '../types/auth'
import type { UserRole } from '../types/auth'

type AuthContextValue = {
  user: AppUser | null
  supabaseUser: Session['user'] | null
  isAuthenticated: boolean
  isDeveloper: boolean
  isLoading: boolean
  authError: string | null
  signIn: (studentId: string, password: string) => Promise<UserRole>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  supabaseUser: null,
  isAuthenticated: false,
  isDeveloper: false,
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
  const isDeveloper = session?.user.app_metadata?.dev === true

  async function signIn(studentId: string, password: string): Promise<UserRole> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase.functions.invoke<{
      access_token?: string
      refresh_token?: string
    }>('auth-api', {
      body: { action: 'login', studentId, password },
    })
    if (error) throw new Error(await getAuthApiErrorMessage(error))
    if (!data?.access_token || !data.refresh_token) {
      throw new Error('Login failed. The server returned an invalid session.')
    }

    const { data: sessionData, error: sessionError } = await supabase.auth.setSession({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
    })
    if (sessionError) throw sessionError

    const signedInRole = sessionData.user?.app_metadata.role
    if (signedInRole !== 'admin' && signedInRole !== 'user') {
      await supabase.auth.signOut()
      throw new Error('This account does not have an authorized ProfLink role.')
    }

    if (!sessionData.session) {
      throw new Error('Could not establish an authenticated session.')
    }
    setSession(sessionData.session)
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
        supabaseUser: session?.user ?? null,
        isAuthenticated: user !== null,
        isDeveloper,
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
