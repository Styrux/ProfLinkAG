import type { ReactNode } from 'react'
import { BriefcaseBusiness, Link2, Mail, Phone } from 'lucide-react'

import { useToast } from '../../components/toastContext'
import { toTitleCase } from '../../lib/name'
import type { ProfessorProfile } from '../../types/planner'

const contactActionClass =
  'group/contact inline-flex h-8 w-8 shrink-0 items-center justify-center gap-0 overflow-hidden rounded-full border border-slate-200 p-0 text-slate-600 transition-[width,gap,border-color,background-color,color,padding] duration-200 ease-out hover:gap-1.5 hover:pl-2 hover:pr-2 hover:border-pup-maroon/30 hover:bg-[#FDF2F2] hover:text-[#800000] focus-visible:gap-1.5 focus-visible:pl-2 focus-visible:pr-2 focus-visible:border-pup-maroon/30 focus-visible:bg-[#FDF2F2] focus-visible:text-[#800000] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pup-maroon/30 motion-reduce:transition-none'
const contactIconClass = 'h-4 w-4 shrink-0'
const contactLabelClass =
  'max-w-0 overflow-hidden whitespace-nowrap text-xs font-medium opacity-0 transition-[max-width,opacity] duration-150 ease-out group-hover/contact:max-w-[4rem] group-hover/contact:opacity-100 group-focus-visible/contact:max-w-[4rem] group-focus-visible/contact:opacity-100 motion-reduce:transition-none'

function externalUrl(value: string) {
  return /^https?:\/\//i.test(value) ? value : `https://${value}`
}

async function copyContact(
  value: string,
  label: string,
  notify: (toast: { message: string }) => void,
) {
  try {
    await navigator.clipboard.writeText(value)
    notify({ message: `${label} copied.` })
  } catch {
    notify({ message: `Could not copy ${label.toLowerCase()}.` })
  }
}

function EmailAction({ email }: { email: string }) {
  const { notify } = useToast()

  return (
    <button
      type="button"
      aria-label="Copy professor email"
      title="Copy email address"
      onClick={() => void copyContact(email, 'Email', notify)}
      className={`${contactActionClass} hover:w-[4.5rem] focus-visible:w-[4.5rem]`}
    >
      <Mail aria-hidden="true" className={contactIconClass} />
      <span aria-hidden="true" className={contactLabelClass}>
        Email
      </span>
    </button>
  )
}

function PhoneAction({ phone }: { phone: string }) {
  const { notify } = useToast()

  return (
    <button
      type="button"
      aria-label={`Copy phone number ${phone}`}
      title="Copy phone number"
      onClick={() => void copyContact(phone, 'Phone number', notify)}
      className={`${contactActionClass} hover:w-[4.75rem] focus-visible:w-[4.75rem]`}
    >
      <Phone aria-hidden="true" className={contactIconClass} />
      <span aria-hidden="true" className={contactLabelClass}>
        Phone
      </span>
    </button>
  )
}

export function ProfessorCard({
  professor,
  onSelect,
  action,
  compact = false,
}: {
  professor: ProfessorProfile
  onSelect?: (professor: ProfessorProfile) => void
  action?: ReactNode
  compact?: boolean
}) {
  const displayName = toTitleCase(professor.name)

  return (
    <article className={`prof-card${compact ? ' prof-card--compact' : ''} relative flex min-h-44 items-start gap-4 rounded-lg border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.06)] transition duration-200 hover:-translate-y-0.5 hover:border-pup-maroon/30`}>
      <span
        aria-hidden="true"
        className="prof-avatar flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-[3px] border-stone-900 text-stone-900"
      >
        <svg viewBox="0 0 40 40" className="h-10 w-10" fill="currentColor">
          <circle cx="20" cy="14" r="8" />
          <path d="M5 36a15 15 0 0 1 30 0z" />
        </svg>
      </span>
      <div className="prof-body flex min-w-0 flex-1 flex-col gap-1 pb-10">
        <button
          type="button"
          aria-label={`View ${displayName}`}
          title={displayName}
          onClick={event => {
            if (onSelect) {
              onSelect(professor)
              event.stopPropagation()
            }
          }}
          className="prof-name max-w-full py-1 text-left text-base font-semibold text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-pup-maroon/40"
        >
          {displayName}
        </button>
        <span className="prof-pills flex min-w-0 flex-nowrap items-center gap-1.5">
          <span
            title={professor.collegeName ?? undefined}
            className="shrink-0 rounded-full bg-[#FDF2F2] px-2.5 py-1 text-xs font-medium text-[#800000]"
          >
            {professor.collegeCode}
          </span>
          {professor.departmentName ? (
            <span
              title={professor.departmentName}
              className="min-w-0 max-w-full truncate rounded-full bg-[#F1F5F9] px-2.5 py-1 text-xs font-medium text-[#334155]"
            >
              {professor.departmentName}
            </span>
          ) : null}
        </span>
        <span className="prof-icons mt-auto flex items-center gap-2 pt-2">
          {professor.email ? <EmailAction email={professor.email} /> : null}
          {professor.facebook ? (
            <a
              href={externalUrl(professor.facebook)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook"
              title="Facebook"
              className={`${contactActionClass} hover:w-[6.5rem] hover:pr-2.5 focus-visible:w-[6.5rem] focus-visible:pr-2.5`}
            >
              <Link2 aria-hidden="true" className={contactIconClass} />
              <span aria-hidden="true" className={contactLabelClass}>
                Facebook
              </span>
            </a>
          ) : null}
          {professor.linkedin ? (
            <a
              href={externalUrl(professor.linkedin)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="LinkedIn"
              title="LinkedIn"
              className={`${contactActionClass} hover:w-[5.5rem] focus-visible:w-[5.5rem]`}
            >
              <BriefcaseBusiness aria-hidden="true" className={contactIconClass} />
              <span aria-hidden="true" className={contactLabelClass}>
                LinkedIn
              </span>
            </a>
          ) : null}
          {professor.phone && professor.phone_consent ? (
            <PhoneAction phone={professor.phone} />
          ) : null}
        </span>
      </div>
      {action ? (
        <div className={compact ? 'card-action' : 'card-action card-action--schedule'}>
          {action}
        </div>
      ) : null}
    </article>
  )
}
