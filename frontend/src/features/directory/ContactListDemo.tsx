const demoContacts = [
  {
    label: 'Email',
    value: 'sample.professor@example.invalid',
    href: 'mailto:sample.professor@example.invalid',
  },
  {
    label: 'Facebook',
    value: 'facebook.invalid/sample-professor',
    href: 'https://facebook.invalid/sample-professor',
  },
  {
    label: 'LinkedIn',
    value: 'linkedin.invalid/in/sample-professor',
    href: 'https://linkedin.invalid/in/sample-professor',
  },
]

export default function ContactListDemo() {
  return (
    <section aria-labelledby="contact-demo-heading" className="mt-8">
      <div className="mb-3">
        <h2 id="contact-demo-heading" className="text-lg font-semibold text-slate-900">
          Professor contact card demo
        </h2>
        <p className="mt-1 text-xs text-stone-500">
          Fictional sample only — these details are not real and are not loaded from the database.
        </p>
      </div>

      <article className="flex max-w-xl items-start gap-4 rounded-lg border border-stone-200/80 bg-gradient-to-br from-[#f8f8f1] via-[#f2f2e8] to-[#ececdf] p-4 shadow-panel">
        <span
          aria-hidden="true"
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-[3px] border-stone-900 text-stone-900"
        >
          <svg viewBox="0 0 40 40" className="h-10 w-10" fill="currentColor">
            <circle cx="20" cy="14" r="8" />
            <path d="M5 36a15 15 0 0 1 30 0z" />
          </svg>
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-slate-800">Sample Professor (Demo)</h3>
          <p className="mt-0.5 text-xs text-stone-600">Sample College · Sample Department</p>
          <ul aria-label="Demo contact list" className="mt-3 space-y-1">
            {demoContacts.map(contact => (
              <li key={contact.label} className="truncate text-xs">
                <span className="font-medium text-stone-700">{contact.label}: </span>
                <a
                  href={contact.href}
                  className="text-pup-maroon underline decoration-pup-maroon/40 underline-offset-2"
                >
                  {contact.value}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </article>
    </section>
  )
}
