import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_PREFERENCES, savePreferences } from '@/lib/prefs'
import type { LocalePreference } from '@/lib/i18n/locale'
import { I18nProvider } from './i18n'
import { useI18n } from './i18n-context'
import { PreferencesProvider } from './preferences'
import { usePreferences } from './preferences-context'

function Probe() {
  const { locale, plural, t } = useI18n()
  const { setPreference } = usePreferences()

  return (
    <div>
      <span data-testid="locale">{locale}</span>
      <span data-testid="title">{t('settings.title')}</span>
      <span data-testid="plural">{plural('mailbox.messages', 2)}</span>
      <button type="button" onClick={() => setPreference('locale', 'en')}>
        switch to English
      </button>
    </div>
  )
}

function renderProbe(locale: LocalePreference) {
  savePreferences({ ...DEFAULT_PREFERENCES, locale })
  return render(
    <PreferencesProvider>
      <I18nProvider>
        <Probe />
      </I18nProvider>
    </PreferencesProvider>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('I18nProvider', () => {
  it('resolves the stored locale and updates lang on preference changes', async () => {
    renderProbe('es')

    expect(screen.getByTestId('locale')).toHaveTextContent('es')
    expect(screen.getByTestId('title')).toHaveTextContent('Ajustes')
    expect(screen.getByTestId('plural')).toHaveTextContent('2 mensajes')
    expect(document.documentElement.lang).toBe('es')

    fireEvent.click(screen.getByRole('button', { name: 'switch to English' }))

    await waitFor(() => {
      expect(screen.getByTestId('locale')).toHaveTextContent('en')
      expect(screen.getByTestId('title')).toHaveTextContent('Settings')
      expect(screen.getByTestId('plural')).toHaveTextContent('2 messages')
      expect(document.documentElement.lang).toBe('en')
    })
  })

  it('resolves the system preference from navigator languages', () => {
    vi.stubGlobal('navigator', { languages: ['fr-FR', 'es-ES'] })

    renderProbe('system')

    expect(screen.getByTestId('locale')).toHaveTextContent('es')
    expect(screen.getByTestId('title')).toHaveTextContent('Ajustes')
    expect(document.documentElement.lang).toBe('es')
  })
})
