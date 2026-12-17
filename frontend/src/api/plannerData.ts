import { getSupabaseClient } from '../lib/supabase'

export type AccountPlannerDataType = 'weekly_schedule' | 'calendar_entries'

type PlannerDataRow = {
  data: unknown
}

function parseEntries<T extends { id: string }>(value: unknown): T[] {
  if (!Array.isArray(value) || value.some(entry => !entry || typeof entry.id !== 'string')) {
    throw new Error('Saved planner data is invalid.')
  }
  return value as T[]
}

function readLegacyEntries<T extends { id: string }>(storageKey: string): T[] | null {
  const raw = window.localStorage.getItem(storageKey)
  return raw === null ? null : parseEntries<T>(JSON.parse(raw))
}

async function writePlannerData<T extends { id: string }>(
  userId: string,
  dataType: AccountPlannerDataType,
  entries: T[],
) {
  const { error } = await getSupabaseClient()
    .from('account_planner_data')
    .upsert(
      {
        user_id: userId,
        data_type: dataType,
        data: entries,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,data_type' },
    )

  if (error) throw error
}

export async function fetchAccountPlannerData<T extends { id: string }>(
  userId: string,
  dataType: AccountPlannerDataType,
  legacyStorageKey: string,
): Promise<T[]> {
  const { data, error } = await getSupabaseClient()
    .from('account_planner_data')
    .select('data')
    .eq('user_id', userId)
    .eq('data_type', dataType)
    .maybeSingle()

  if (error) throw error

  const accountEntries =
    data === null ? null : parseEntries<T>((data as PlannerDataRow).data)
  const legacyEntries = readLegacyEntries<T>(legacyStorageKey)

  if (accountEntries === null && legacyEntries?.length) {
    await writePlannerData(userId, dataType, legacyEntries)
    window.localStorage.removeItem(legacyStorageKey)
    return legacyEntries
  }

  if (accountEntries !== null && legacyEntries) {
    const accountIds = new Set(accountEntries.map(entry => entry.id))
    const merged = [
      ...accountEntries,
      ...legacyEntries.filter(entry => !accountIds.has(entry.id)),
    ]
    if (merged.length !== accountEntries.length) {
      await writePlannerData(userId, dataType, merged)
    }
    window.localStorage.removeItem(legacyStorageKey)
    return merged
  }

  return accountEntries ?? []
}

export async function saveAccountPlannerData<T extends { id: string }>(
  userId: string,
  dataType: AccountPlannerDataType,
  entries: T[],
) {
  await writePlannerData(userId, dataType, entries)
}
