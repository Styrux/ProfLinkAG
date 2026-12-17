import { Link } from 'react-router-dom'

export function LoginPlaceholderPage({ title }: { title: string }) {
  return (
    <main className="app-page-background flex min-h-screen items-center justify-center px-4 py-6">
      <section className="app-glass-panel w-full max-w-[660px] overflow-hidden">
        <header className="bg-[#900008] px-7 py-5 text-[#f7f3e7] sm:px-12">
          <h1 className="text-[30px] font-black leading-none tracking-tight">ProfLink</h1>
          <p className="mt-1 text-sm sm:text-base">
            Centralized Professor Directory and Schedule Builder System
          </p>
        </header>
        <div className="px-7 py-10 sm:px-12 sm:py-14">
          <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
          <p role="status" className="mt-3 text-sm text-stone-600">
            This page is still in progress.
          </p>
          <Link
            to="/"
            state={{ openLogin: true }}
            className="app-secondary-button mt-6 inline-flex min-h-11 items-center px-5 py-2.5 text-sm"
          >
            Back to ProfLink
          </Link>
        </div>
      </section>
    </main>
  )
}
