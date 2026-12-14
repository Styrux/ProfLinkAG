import DirectoryFeature from '../features/directory/DirectoryFeature'
import ContactListDemo from '../features/directory/ContactListDemo'

export function DirectoryPage() {
  return (
    <div className="app-glass-panel mx-auto w-full max-w-[1400px] space-y-8 p-4 sm:p-6">
      <DirectoryFeature />
      <ContactListDemo />
    </div>
  )
}
