import type { ReactNode } from 'react'
import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

const baseNavItems = [
  { to: '/', label: 'Home', icon: 'home' },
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
  const [signOutError, setSignOutError] = useState<string | null>(null)
  const navItems = [
    ...baseNavItems,
    ...(user?.role === 'admin' ? [{ to: '/admin', label: 'Admin', icon: 'admin' as const }] : []),
  ]

  async function handleSignOut() {
    setSignOutError(null)
    try {
      await signOut()
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : 'Could not sign out.')
    }
  }

  return (
    <div className="min-h-screen bg-white text-slate-900 md:flex">
      <aside className="group flex w-full shrink-0 flex-col border-b border-[#e7e5d8] bg-[#f2f2e8] px-4 py-4 md:fixed md:inset-y-0 md:left-0 md:z-30 md:h-screen md:w-[60px] md:overflow-hidden md:border-b-0 md:border-r md:px-2 md:transition-[width] md:duration-200 md:ease-out md:hover:w-52 md:focus-within:w-52">
        <NavLink
          to="/"
          aria-label="ProfLink home"
          className="mb-5 flex w-full items-center justify-start gap-1.5 self-start text-[22px] font-extrabold leading-none tracking-tight text-pup-maroon md:gap-0 md:justify-center md:group-hover:gap-1.5 md:group-hover:justify-start md:group-focus-within:gap-1.5 md:group-focus-within:justify-start"
        >
          <img
            src="/proflink-mascot.png"
            alt=""
            aria-hidden="true"
            className="h-7 w-7 scale-105 rounded-full border border-[#d9a800] object-contain shadow-sm"
          />
          <span className="md:max-w-0 md:overflow-hidden md:whitespace-nowrap md:opacity-0 md:transition-all md:duration-200 md:group-hover:max-w-40 md:group-hover:opacity-100 md:group-focus-within:max-w-40 md:group-focus-within:opacity-100">
            Prof<span className="text-[#e7ae00]">Link</span>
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
              end={item.to === '/'}
              aria-label={item.label}
              className={({ isActive }) =>
                `flex shrink-0 items-center gap-2 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors md:mx-auto md:h-10 md:w-10 md:gap-0 md:justify-center md:px-0 md:group-hover:mx-0 md:group-hover:h-auto md:group-hover:w-full md:group-hover:gap-2 md:group-hover:justify-start md:group-hover:px-2.5 md:group-focus-within:mx-0 md:group-focus-within:h-auto md:group-focus-within:w-full md:group-focus-within:gap-2 md:group-focus-within:justify-start md:group-focus-within:px-2.5 ${
                  isActive
                    ? 'bg-white text-pup-maroon shadow-sm'
                    : 'text-slate-700 hover:bg-white/70 hover:text-pup-maroon'
                }`
              }
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                <NavIcon name={item.icon} />
              </span>
              <span className="md:max-w-0 md:overflow-hidden md:whitespace-nowrap md:opacity-0 md:transition-all md:duration-200 md:group-hover:max-w-40 md:group-hover:opacity-100 md:group-focus-within:max-w-40 md:group-focus-within:opacity-100">
                {item.label}
              </span>
            </NavLink>
          ))}
        </nav>

        <button
          type="button"
          onClick={() => void handleSignOut()}
          aria-label="Sign out"
          className="mt-4 flex shrink-0 items-center gap-2 rounded-md bg-pup-maroon px-2.5 py-2 text-[12px] font-medium text-white shadow-sm transition-colors hover:bg-[#690000] md:mx-auto md:mt-auto md:h-10 md:w-10 md:gap-0 md:justify-center md:px-0 md:group-hover:mx-0 md:group-hover:h-auto md:group-hover:w-full md:group-hover:gap-2 md:group-hover:justify-start md:group-hover:px-2.5 md:group-focus-within:mx-0 md:group-focus-within:h-auto md:group-focus-within:w-full md:group-focus-within:gap-2 md:group-focus-within:justify-start md:group-focus-within:px-2.5"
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
          <span className="md:max-w-0 md:overflow-hidden md:whitespace-nowrap md:opacity-0 md:transition-all md:duration-200 md:group-hover:max-w-40 md:group-hover:opacity-100 md:group-focus-within:max-w-40 md:group-focus-within:opacity-100">
            Sign out
          </span>
        </button>
        {signOutError ? (
          <p role="alert" className="mt-2 text-xs text-red-700">
            {signOutError}
          </p>
        ) : null}
      </aside>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col md:ml-[60px]">
        <div aria-hidden="true" className="h-9 shrink-0 bg-[#800000] shadow-sm" />
        <main className="min-h-0 flex-1 px-4 py-6 sm:px-7 sm:py-8 lg:px-11">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
