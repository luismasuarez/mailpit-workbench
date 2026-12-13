import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SidebarProvider } from '@/components/ui/sidebar'
import type { ShellStatus } from '@/app/AppShell'
import { createTestWrapper } from '@/test/render'
import { AppSidebar } from './app-sidebar'

const status: ShellStatus = {
  connected: true,
  version: '1.34.1',
  live: true,
  total: 1,
  smtpAddress: '127.0.0.1:1025',
}

function renderSidebar() {
  return render(
    <SidebarProvider>
      <AppSidebar
        tags={{ 'wb.project.alpha': 1 }}
        activeTag={null}
        onSelectTag={() => {}}
        status={status}
      />
    </SidebarProvider>,
    { wrapper: createTestWrapper({ locale: 'en' }) },
  )
}

describe('AppSidebar', () => {
  it('renders its navigation labels in English', () => {
    renderSidebar()

    expect(screen.getByText('Mailboxes')).toBeInTheDocument()
    expect(screen.getByText('All')).toBeInTheDocument()
    expect(screen.getByText('No project')).toBeInTheDocument()
    expect(screen.getByText('Settings')).toBeInTheDocument()
    expect(screen.getByText('Open Mailpit')).toBeInTheDocument()
  })
})
