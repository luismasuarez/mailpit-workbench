import { createBrowserRouter, Navigate } from 'react-router-dom'
import { MailboxPage } from '@/features/mailbox/MailboxPage'
import { SettingsPage } from '@/features/settings/SettingsPage'
import { RouteErrorBoundary } from './RouteErrorBoundary'
import { ShellLayout } from './ShellLayout'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <ShellLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <MailboxPage /> },
      { path: 'ajustes', element: <Navigate to="/ajustes/apariencia" replace /> },
      { path: 'ajustes/:section', element: <SettingsPage /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])
