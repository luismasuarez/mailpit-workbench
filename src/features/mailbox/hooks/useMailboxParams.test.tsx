import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useLocation } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { createTestWrapper } from '@/test/render'
import { canonicalizeMailboxParams, useMailboxParams } from './useMailboxParams'

function NavigationHarness() {
  const { selectTag } = useMailboxParams()
  const location = useLocation()

  return (
    <div>
      <button type="button" onClick={() => selectTag('wb.project.beta')}>
        Proyecto beta
      </button>
      <button type="button" onClick={() => selectTag(null)}>
        Todos
      </button>
      <output data-testid="location">
        {location.pathname}
        {location.search}
      </output>
    </div>
  )
}

describe('useMailboxParams', () => {
  it('drops empty values and explicit defaults from the URL', () => {
    const next = canonicalizeMailboxParams(
      new URLSearchParams('page=1&pageSize=50&q=&tag=&id='),
    )
    expect(next?.toString()).toBe('')

    expect(canonicalizeMailboxParams(new URLSearchParams('page=2&pageSize=100&q=hola'))).toBeNull()
  })

  it('clears id and page when the tag changes, keeping q and pageSize', async () => {
    render(<NavigationHarness />, {
      wrapper: createTestWrapper({
        route: '/?tag=wb.project.alfa&id=msg-1&page=3&q=hola&pageSize=100',
      }),
    })

    fireEvent.click(screen.getByRole('button', { name: 'Proyecto beta' }))

    await waitFor(() =>
      expect(screen.getByTestId('location').textContent).toBe(
        '/?tag=wb.project.beta&q=hola&pageSize=100',
      ),
    )
  })

  it('returns to the mailbox when a tag is selected from settings', async () => {
    render(<NavigationHarness />, {
      wrapper: createTestWrapper({ route: '/ajustes/apariencia' }),
    })

    fireEvent.click(screen.getByRole('button', { name: 'Todos' }))

    await waitFor(() => expect(screen.getByTestId('location').textContent).toBe('/'))
  })
})
