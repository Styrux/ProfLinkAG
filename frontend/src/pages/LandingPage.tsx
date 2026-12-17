import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { X } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'

import { CreateAccountForm } from './CreateAccountForm'
import { LoginForm } from './LoginForm'
import './signup.css'

function shouldOpenLogin(state: unknown) {
  return (
    state !== null && typeof state === 'object' && 'openLogin' in state && state.openLogin === true
  )
}

export function LandingPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const loginRequested = shouldOpenLogin(location.state)
  const [activeDialog, setActiveDialog] = useState<'login' | 'create' | null>(() =>
    loginRequested ? 'login' : null,
  )
  const dialogTrigger = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLElement>(null)
  const hasOpenedDialog = useRef(false)

  useEffect(() => {
    if (loginRequested) {
      navigate(location.pathname, { replace: true, state: null })
    }
  }, [location.pathname, loginRequested, navigate])

  useEffect(() => {
    if (activeDialog) {
      hasOpenedDialog.current = true
      const inputLabel = activeDialog === 'login' ? 'Student ID' : 'Full name'
      dialogRef.current?.querySelector<HTMLInputElement>(`[aria-label="${inputLabel}"]`)?.focus()
    } else if (hasOpenedDialog.current) {
      hasOpenedDialog.current = false
      dialogTrigger.current?.focus()
    }
  }, [activeDialog])

  function openDialog(dialog: 'login' | 'create', event: MouseEvent<HTMLButtonElement>) {
    dialogTrigger.current = event.currentTarget
    setActiveDialog(dialog)
  }

  function closeDialog() {
    setActiveDialog(null)
  }

  function handleDialogKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      closeDialog()
      return
    }

    if (event.key !== 'Tab') return
    const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), a[href]',
    )
    if (!focusable?.length) return

    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return (
    <div className="landing-page min-h-screen">
      <div
        aria-hidden={activeDialog !== null}
        inert={activeDialog !== null}
        className="flex min-h-screen flex-col"
      >
        <div aria-hidden="true" className="h-8 w-full shrink-0 bg-pup-maroon" />
        <main className="flex flex-1 items-center px-6 py-10 sm:px-10 sm:py-14 lg:px-20">
          <div className="landing-glass-panel mx-auto grid w-full min-w-0 max-w-[1240px] grid-cols-1 items-center gap-5 p-5 motion-safe:animate-[landing-reveal_650ms_cubic-bezier(0.16,1,0.3,1)_both] md:grid-cols-[1.2fr_0.8fr] md:gap-8 md:p-7 lg:gap-14 lg:p-9">
            <section className="order-1 min-w-0 w-full max-w-[710px]">
              <h1 className="proflink-wordmark whitespace-nowrap text-[clamp(2.5rem,5vw,4.5rem)] leading-[1.05] tracking-[-0.025em]">
                <span className="text-pup-maroon">Prof</span>
                <span className="text-[#F5B301]">Link</span>
              </h1>
              <p className="mt-1 text-sm font-semibold leading-snug text-pup-maroon sm:text-base">
                Centralized Professor Directory and Scheduling System
              </p>
              <p className="mt-5 w-full max-w-[68ch] text-[15px] leading-[1.65] text-slate-700 sm:text-base">
                Having trouble finding your professor? Adjustment period is ending and still have no
                way to contact them? Use ProfLink! ProfLink is the centralized faculty directory and
                schedule-building platform designed specifically for the PUP community. Effortlessly
                search for instructors across colleges and departments, find their verified contact
                details and office locations, and organize your semester using the built-in class
                schedule maker—all in one&nbsp;place.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  ref={dialogTrigger}
                  type="button"
                  onClick={event => openDialog('login', event)}
                  className="min-h-12 min-w-[130px] rounded-xl bg-pup-maroon px-7 py-3 text-sm font-bold text-white shadow-[0_8px_18px_rgba(128,0,0,0.2)] transition-[transform,background-color,box-shadow] hover:-translate-y-0.5 hover:bg-[#690000] hover:shadow-[0_10px_22px_rgba(128,0,0,0.24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pup-maroon focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={event => openDialog('create', event)}
                  className="min-h-12 min-w-[170px] rounded-xl border border-pup-maroon/25 bg-white/65 px-6 py-3 text-sm font-bold text-pup-maroon shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] backdrop-blur-sm transition-[transform,background-color,border-color] hover:-translate-y-0.5 hover:border-pup-maroon/45 hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pup-maroon focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                >
                  Create account
                </button>
              </div>
            </section>
            <div className="order-2 flex justify-center md:justify-end">
              <img
                src="/proflink-mascot.png"
                alt="ProfLink's yellow star mascot wearing a graduation cap and holding a book"
                fetchPriority="high"
                className="h-auto w-[min(74vw,390px)] object-contain md:w-full md:max-w-[430px]"
              />
            </div>
          </div>
        </main>
      </div>

      {activeDialog ? (
        <div
          className="popup-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-950/30 p-4 backdrop-blur-sm"
          onMouseDown={event => {
            if (event.target === event.currentTarget) closeDialog()
          }}
        >
          <section
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={activeDialog === 'login' ? 'login-title' : 'signup-title'}
            onKeyDown={handleDialogKeyDown}
            className={
              activeDialog === 'create'
                ? 'signup-panel popup-panel'
                : 'popup-panel max-h-[90vh] w-full max-w-[440px] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_24px_70px_rgba(15,23,42,0.24)] sm:p-8'
            }
          >
            {activeDialog === 'create' ? (
              <div className="signup-head">
                <h2 id="signup-title">Create account</h2>
                <p>Enter the code from your admin</p>
                <button
                  type="button"
                  aria-label="Close create account"
                  onClick={closeDialog}
                  className="signup-close"
                >
                  <X aria-hidden="true" size={20} />
                </button>
              </div>
            ) : (
              <div className="mb-6 flex items-start justify-between gap-4">
                <p className="mt-1 text-sm text-slate-600">
                  Sign in to continue
                </p>
                <button
                  type="button"
                  aria-label="Close login"
                  onClick={closeDialog}
                  className="-mr-2 -mt-2 grid h-10 w-10 place-items-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pup-maroon"
                >
                  <X aria-hidden="true" size={20} />
                </button>
              </div>
            )}
            {activeDialog === 'login' ? (
              <LoginForm autoFocusStudentId />
            ) : (
              <CreateAccountForm onCreated={() => setActiveDialog('login')} />
            )}
          </section>
        </div>
      ) : null}
    </div>
  )
}
