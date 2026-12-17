import { useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'

import { getSupabaseClient } from '../lib/supabase'
import './ProfileBox.css'

type MyProfile = {
  student_id: string
  full_name: string | null
  program: string | null
  section: string | null
}

function useMyProfile(userId?: string) {
  const [result, setResult] = useState<{
    userId: string
    profile: MyProfile | null
    failed: boolean
  } | null>(null)

  useEffect(() => {
    if (!userId) return

    let cancelled = false
    void (async () => {
      try {
        const { data, error } = await getSupabaseClient()
          .rpc('get_my_profile')
          .maybeSingle()
        if (!cancelled) {
          setResult({
            userId,
            profile: error ? null : (data as MyProfile | null),
            failed: Boolean(error),
          })
        }
      } catch {
        if (!cancelled) setResult({ userId, profile: null, failed: true })
      }
    })()

    return () => {
      cancelled = true
    }
  }, [userId])

  return {
    profile: result && result.userId === userId ? result.profile : null,
    loading: Boolean(userId && result?.userId !== userId),
    failed: Boolean(result && result.userId === userId && result.failed),
  }
}

function ProfileAvatar({ size }: { size: number }) {
  return (
    <img
      className="profile-avatar"
      src="/profile-mascot.png"
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      style={{ width: size, height: size }}
    />
  )
}

export function ProfileBox({ user, collapsed = false }: { user: User | null; collapsed?: boolean }) {
  const { profile, loading, failed } = useMyProfile(user?.id)
  const metadata = user?.app_metadata

  const studentId = failed ? '' : profile?.student_id ?? ''
  const hasStudentId = studentId.trim() !== ''
  const storedName = failed ? null : profile?.full_name
  const hasName = typeof storedName === 'string' && storedName.trim() !== ''
  const name = hasName ? storedName : hasStudentId ? studentId : 'Signed in'
  const department =
    typeof metadata?.department === 'string' && metadata.department.trim()
      ? metadata.department
      : ''
  const detail = failed
    ? ''
    : metadata?.dev === true
      ? 'Developer'
      : metadata?.role === 'admin'
        ? department
          ? `Admin · ${department}`
          : 'Admin'
        : [profile?.program, profile?.section]
            .map(value => value?.trim())
            .filter(Boolean)
            .join(' ')
  const showId = hasName && hasStudentId
  const tooltip = hasStudentId && hasName ? `${name} · ${studentId}` : name

  if (collapsed) {
    return (
      <div className="profile-box is-collapsed" title={tooltip}>
        <ProfileAvatar size={36} />
      </div>
    )
  }

  return (
    <div className="profile-box" aria-label="Your profile">
      <ProfileAvatar size={40} />
      <div className="profile-text">
        {loading ? (
          <>
            <span className="profile-skel" style={{ width: '70%' }} />
            <span className="profile-skel" style={{ width: '45%' }} />
          </>
        ) : (
          <>
            <div className="profile-name" title={name}>
              {name}
            </div>
            {detail ? (
              <div className="profile-detail" title={detail}>
                {detail}
              </div>
            ) : null}
            {showId ? (
              <div className="profile-id" title={studentId}>
                {studentId}
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}
