import { useCallback, useEffect, useRef, useState } from 'react'

import {
  fetchAccountPlannerData,
  saveAccountPlannerData,
  type AccountPlannerDataType,
} from '../api/plannerData'
import { useAuth } from './useAuth'

type PlannerDataState<T> = {
  userId: string | null
  data: T[]
  loading: boolean
  error: string | null
}

export function useAccountPlannerData<T extends { id: string }>(
  dataType: AccountPlannerDataType,
  legacyStorageKey: string,
) {
  const { user, isLoading: authLoading } = useAuth()
  const userId = user?.id ?? null
  const [state, setState] = useState<PlannerDataState<T>>({
    userId: null,
    data: [],
    loading: false,
    error: null,
  })
  const stateRef = useRef(state)
  const writeQueue = useRef(Promise.resolve())

  const replaceState = useCallback((next: PlannerDataState<T>) => {
    stateRef.current = next
    setState(next)
  }, [])

  useEffect(() => {
    let active = true
    if (!userId) {
      return () => {
        active = false
      }
    }

    void fetchAccountPlannerData<T>(userId, dataType, legacyStorageKey)
      .then(data => {
        if (active) replaceState({ userId, data, loading: false, error: null })
      })
      .catch(error => {
        if (active) {
          replaceState({
            userId,
            data: [],
            loading: false,
            error: error instanceof Error ? error.message : 'Could not load saved planner data.',
          })
        }
      })

    return () => {
      active = false
    }
  }, [dataType, legacyStorageKey, replaceState, userId])

  const setData = useCallback(
    async (nextValue: T[] | ((current: T[]) => T[])) => {
      if (
        !userId ||
        authLoading ||
        stateRef.current.userId !== userId ||
        stateRef.current.loading ||
        stateRef.current.error
      ) {
        return false
      }

      const task = writeQueue.current.then(async () => {
        const current = stateRef.current
        if (current.userId !== userId) return
        const next =
          typeof nextValue === 'function' ? nextValue(current.data) : nextValue
        await saveAccountPlannerData(userId, dataType, next)
        if (stateRef.current.userId === userId) {
          replaceState({ userId, data: next, loading: false, error: null })
        }
      })
      writeQueue.current = task.then(
        () => undefined,
        () => undefined,
      )

      try {
        await task
        return true
      } catch (error) {
        if (stateRef.current.userId === userId) {
          replaceState({
            ...stateRef.current,
            error:
              error instanceof Error ? error.message : 'Could not save planner data to your account.',
          })
        }
        return false
      }
    },
    [authLoading, dataType, replaceState, userId],
  )

  const matchesUser = state.userId === userId
  return {
    data: userId && matchesUser ? state.data : [],
    setData,
    loading: authLoading || (userId ? !matchesUser || state.loading : false),
    error: userId && matchesUser ? state.error : null,
  }
}
