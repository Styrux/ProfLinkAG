import { Button, Card, Input } from '../components'

export function LoginPage() {
  return (
    <div className="mx-auto max-w-lg py-10">
      <Card className="space-y-5">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-pup-maroon">Access</p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">Login</h1>
        </div>

        <form className="space-y-4">
          <Input label="Email" type="email" placeholder="name@pup.edu.ph" />
          <Input label="Password" type="password" placeholder="••••••••" />
          <Button type="submit" className="w-full">Continue</Button>
        </form>
      </Card>
    </div>
  )
}
