import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { MessageCircle, X } from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useToast } from '../components/toastContext'
import { useAuth } from '../hooks/useAuth'
import { getSupabaseClient } from '../lib/supabase'

const baseNavItems = [
  { to: '/directory', label: 'Home', icon: 'home' },
  { to: '/schedule', label: 'My Schedule', icon: 'schedule' },
  { to: '/calendar', label: 'Calendar', icon: 'calendar' },
  { to: '/offices', label: 'Student Services', icon: 'people' },
] as const

type NavIconName = (typeof baseNavItems)[number]['icon'] | 'admin'

function NavIcon({ name }: { name: NavIconName }) {
  const paths: Record<NavIconName, ReactNode> = {
    home: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </>
    ),
    schedule: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M7 3v4M17 3v4M3 10h18M8 14h3M8 17h6" />
        <circle cx="17" cy="16" r="3" />
        <path d="M17 14.5v1.7l1.2.8" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M7 3v4M17 3v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01" />
      </>
    ),
    people: (
      <>
        <circle cx="9" cy="8" r="3" />
        <path d="M3 20v-1a6 6 0 0 1 12 0v1M16 5.2a3 3 0 0 1 0 5.6M18 14a5 5 0 0 1 3 4.6V20" />
      </>
    ),
    admin: (
      <>
        <path d="M12 3 4 7v5c0 5 3.4 8 8 9 4.6-1 8-4 8-9V7z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
  }

  return (
    <svg
      aria-hidden="true"
      className="h-[18px] w-[18px] shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  )
}

export function MainLayout() {
  const { user, signOut } = useAuth()
  const { notify } = useToast()
  const location = useLocation()
  const [unreadCount, setUnreadCount] = useState(0)
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false)
  const navItems = [
    ...baseNavItems,
    ...(user?.role === 'admin' ? [{ to: '/admin', label: 'Admin', icon: 'admin' as const }] : []),
  ]

  async function handleSignOut() {
    try {
      await signOut()
    } catch (error) {
      notify({ message: error instanceof Error ? error.message : 'Could not sign out.' })
    }
  }

  function confirmSignOut() {
    setShowSignOutConfirm(false)
    void handleSignOut()
  }

  useEffect(() => {
    if (!user) return
    let active = true
    const supabase = getSupabaseClient()

    async function refreshUnreadCount() {
      const { count, error } = await supabase
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .eq('recipient_id', user.id)
        .is('read_at', null)
      if (!active) return
      if (error) {
        notify({ message: error.message })
        return
      }
      setUnreadCount(count ?? 0)
    }

    void refreshUnreadCount().catch(error => {
      if (active) {
        notify({
          message: error instanceof Error ? error.message : 'Could not load unread messages.',
        })
      }
    })
    const channel = supabase
      .channel(`message-notifications-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `recipient_id=eq.${user.id}`,
        },
        () => {
          void refreshUnreadCount().catch(error => {
            if (active) {
              notify(
                error instanceof Error
                  ? { message: error.message }
                  : { message: 'Could not refresh unread messages.' },
              )
            }
          })
        },
      )
      .subscribe((status, error) => {
        if (active && (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT')) {
          notify({ message: error?.message ?? 'Live unread message updates are unavailable.' })
        }
      })
    const handleRead = () => {
      void refreshUnreadCount().catch(error => {
        if (active) {
          notify({
            message: error instanceof Error ? error.message : 'Could not refresh unread messages.',
          })
        }
      })
    }
    window.addEventListener('proflink:messages-read', handleRead)

    return () => {
      active = false
      window.removeEventListener('proflink:messages-read', handleRead)
      void supabase.removeChannel(channel)
    }
  }, [location.pathname, notify, user])

  return (
    <div className="app-page-background min-h-screen text-slate-900 md:flex">
      <aside className="group flex w-full shrink-0 flex-col border-b border-[#e7e5d8] bg-[#f2f2e8] px-4 py-4 md:fixed md:inset-y-0 md:left-0 md:z-30 md:h-screen md:w-[60px] md:overflow-hidden md:border-b-0 md:border-r md:px-2 md:transition-[width] md:duration-300 md:ease-in-out md:hover:w-52 md:focus-within:w-52">
        <NavLink
          to="/directory"
          aria-label="ProfLink home"
          className="mb-5 flex w-full items-center justify-start gap-1.5 self-start text-[22px] font-extrabold leading-none tracking-tight text-pup-maroon md:gap-1.5 md:justify-start md:pl-2"
        >
          <img
            src="/proflink-mascot.png"
            alt=""
            aria-hidden="true"
            className="h-7 w-7 scale-105 rounded-full border border-[#d9a800] object-contain shadow-sm"
          />
          <span className="proflink-wordmark font-normal md:max-w-0 md:overflow-hidden md:whitespace-nowrap md:opacity-0 md:transition-[max-width,opacity] md:duration-300 md:ease-in-out md:group-hover:max-w-40 md:group-hover:opacity-100 md:group-focus-within:max-w-40 md:group-focus-within:opacity-100">
            Prof<span className="text-[#F5B301]">Link</span>
          </span>
        </NavLink>

        <nav
          aria-label="Main navigation"
          className="flex gap-2 overflow-x-auto md:flex-col md:overflow-visible"
        >
          {navItems.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/directory'}
              aria-label={item.label}
              className={({ isActive }) =>
                `flex shrink-0 items-center gap-2 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors md:w-full md:justify-start md:gap-2 md:px-2.5 ${
                  isActive
                    ? 'bg-white text-pup-maroon shadow-sm'
                    : 'text-slate-700 hover:bg-white/70 hover:text-pup-maroon'
                }`
              }
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                <NavIcon name={item.icon} />
              </span>
              <span className="md:max-w-0 md:overflow-hidden md:whitespace-nowrap md:opacity-0 md:transition-[max-width,opacity] md:duration-300 md:ease-in-out md:group-hover:max-w-40 md:group-hover:opacity-100 md:group-focus-within:max-w-40 md:group-focus-within:opacity-100">
                {item.label}
              </span>
            </NavLink>
          ))}
        </nav>

        <button
          type="button"
          onClick={() => setShowSignOutConfirm(true)}
          aria-label="Sign out"
          className="mt-4 flex shrink-0 items-center gap-2 rounded-md bg-pup-maroon px-2.5 py-2 text-[12px] font-medium text-white shadow-sm transition-colors hover:bg-[#690000] md:mt-auto md:h-10 md:w-full md:justify-start md:px-2.5"
        >
          <span
            aria-hidden="true"
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="12" cy="8" r="3" />
              <path d="M5.5 20a6.5 6.5 0 0 1 13 0" />
            </svg>
          </span>
          <span className="md:max-w-0 md:overflow-hidden md:whitespace-nowrap md:opacity-0 md:transition-[max-width,opacity] md:duration-300 md:ease-in-out md:group-hover:max-w-40 md:group-hover:opacity-100 md:group-focus-within:max-w-40 md:group-focus-within:opacity-100">
            Sign out
          </span>
        </button>

        {showSignOutConfirm ? (
          <div
            className="popup-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-950/30 p-4 backdrop-blur-sm"
            onMouseDown={event => {
              if (event.target === event.currentTarget) setShowSignOutConfirm(false)
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="signout-confirm-title"
          >
            <section className="popup-panel w-full max-w-[400px] rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_24px_70px_rgba(15,23,42,0.24)] sm:p-8">
              <div className="mb-6 flex items-start justify-between gap-4">
                <div>
                  <h2 id="signout-confirm-title" className="text-lg font-semibold text-slate-900">
                    Sign out?
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Are you sure you want to sign out of ProfLink?
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setShowSignOutConfirm(false)}
                  className="-mr-2 -mt-2 grid h-10 w-10 place-items-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pup-maroon"
                >
                  <X aria-hidden="true" size={20} />
                </button>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowSignOutConfirm(false)}
                  className="app-secondary-button rounded-md px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmSignOut}
                  className="app-primary-button rounded-md px-4 py-2 text-sm font-medium text-white"
                >
                  Sign out
                </button>
              </div>
            </section>
          </div>
        ) : null}
      </aside>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col md:ml-[60px]">
        <header className="flex h-14 shrink-0 items-center justify-end bg-[#800000] px-4 shadow-sm">
          {user ? (
            <NavLink
              to="/messages"
              aria-label={`Messages${unreadCount ? `, ${unreadCount} unread` : ''}`}
              className="relative flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <MessageCircle aria-hidden="true" className="h-5 w-5" />
              <span>Messages</span>
              {unreadCount ? (
                <span
                  aria-label={`${unreadCount} unread messages`}
                  className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-[10px] font-bold text-pup-maroon"
                >
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              ) : null}
            </NavLink>
          ) : null}
        </header>
        <main className="min-h-0 flex-1 px-4 py-6 sm:px-7 sm:py-8 lg:px-11">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
