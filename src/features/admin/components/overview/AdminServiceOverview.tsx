import type { Tab } from '../../types/admin.types';

type Props = { adminRole?: string; userName: string; onNavigate: (tab: Tab) => void };
type Operation = { tab: Tab; title: string; description: string; action: string };

export default function AdminServiceOverview({ adminRole, userName, onNavigate }: Props) {
  const isPlatformAdmin = adminRole === 'super_admin';
  const operations: Operation[] = [
    ...(adminRole === 'store_admin' ? [{
      tab: 'services' as Tab,
      title: 'Your service menu',
      description: 'Create and maintain the services, prices and delivery details clients can request.',
      action: 'Manage services',
    }] : []),
    {
      tab: 'bookings',
      title: 'Service bookings',
      description: isPlatformAdmin
        ? 'Review provider requests, appointment records and service delivery status.'
        : 'Review incoming requests and keep appointments moving through their delivery stages.',
      action: 'Open bookings',
    },
    ...(isPlatformAdmin ? [{
      tab: 'marketplace' as Tab,
      title: 'Moodboard and taxonomy',
      description: 'Maintain the service categories, subcategories and imagery that power discovery.',
      action: 'Manage Moodboard',
    }] : []),
    {
      tab: 'activities',
      title: 'Administration activity',
      description: 'Review the recorded history of administrator and platform changes.',
      action: 'View activity',
    },
    {
      tab: 'settings',
      title: isPlatformAdmin ? 'Platform access' : 'Account settings',
      description: isPlatformAdmin
        ? 'Manage administrator invitations and platform access controls.'
        : 'Review your administrator account settings.',
      action: 'Open settings',
    },
  ];

  return (
    <section aria-labelledby="service-operations-title" className="mx-auto w-full max-w-5xl px-4 pb-28 pt-7" style={{ color: 'var(--admin-text-primary)' }}>
      <header className="mb-8">
        <h1 id="service-operations-title" className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {isPlatformAdmin ? 'Platform operations' : 'Service operations'}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6" style={{ color: 'var(--admin-text-secondary)' }}>
          Welcome, {userName}. Manage provider activity and the service discovery experience from one place.
        </p>
      </header>
      <section aria-label="Operational areas">
        <div className="divide-y" style={{ borderTop: '1px solid var(--admin-border-subtle)', borderBottom: '1px solid var(--admin-border-subtle)' }}>
          {operations.map((operation) => (
            <button key={operation.tab} type="button" onClick={() => onNavigate(operation.tab)}
              className="group flex w-full items-center justify-between gap-5 py-5 text-left transition-colors"
              style={{ color: 'var(--admin-text-primary)' }}>
              <span className="min-w-0">
                <strong className="block text-base font-semibold">{operation.title}</strong>
                <span className="mt-1 block max-w-2xl text-sm leading-5" style={{ color: 'var(--admin-text-secondary)' }}>{operation.description}</span>
              </span>
              <span className="shrink-0 text-sm font-semibold">{operation.action} <span aria-hidden="true">→</span></span>
            </button>
          ))}
        </div>
      </section>
    </section>
  );
}
