import { useI18n } from '@/app/i18n-context'
import { usePreferences } from '@/app/preferences-context'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { isLocalePreference } from '@/lib/i18n/locale'
import type { DensityPreference, ThemePreference } from '@/lib/prefs'
import { SettingRow } from '../components/SettingRow'
import { SettingsSection } from '../components/SettingsSection'

export function AppearanceSection() {
  const { t } = useI18n()
  const { preferences, resolvedReducedMotion, setPreference } = usePreferences()

  return (
    <SettingsSection
      title={t('settings.section.appearance')}
      description={t('settings.appearance.description')}
      local
    >
      <fieldset className="border-b border-border-soft py-4 last:border-0">
        <legend className="text-sm font-medium">
          {t('settings.appearance.language')}
        </legend>
        <p
          id="settings-language-description"
          className="mt-1 text-xs leading-relaxed text-muted-foreground"
        >
          {t('settings.appearance.languageDescription')}
        </p>
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={preferences.locale}
          onValueChange={(value) => {
            if (isLocalePreference(value)) setPreference('locale', value)
          }}
          aria-describedby="settings-language-description"
          aria-label={t('settings.appearance.language')}
          className="mt-3 w-full sm:w-fit"
        >
          <ToggleGroupItem
            value="system"
            className="flex-1 data-[state=on]:text-foreground sm:flex-none"
          >
            {t('settings.appearance.languageSystem')}
          </ToggleGroupItem>
          <ToggleGroupItem
            value="en"
            className="flex-1 data-[state=on]:text-foreground sm:flex-none"
          >
            English
          </ToggleGroupItem>
          <ToggleGroupItem
            value="es"
            className="flex-1 data-[state=on]:text-foreground sm:flex-none"
          >
            Español
          </ToggleGroupItem>
        </ToggleGroup>
      </fieldset>

      <fieldset className="border-b border-border-soft py-4 last:border-0">
        <legend className="text-sm font-medium">
          {t('settings.appearance.theme')}
        </legend>
        <p
          id="settings-theme-description"
          className="mt-1 text-xs leading-relaxed text-muted-foreground"
        >
          {t('settings.appearance.themeDescription')}
        </p>
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={preferences.theme}
          onValueChange={(value) => {
            if (value) setPreference('theme', value as ThemePreference)
          }}
          aria-describedby="settings-theme-description"
          aria-label={t('settings.appearance.theme')}
          className="mt-3 w-full sm:w-fit"
        >
          <ToggleGroupItem
            value="system"
            className="flex-1 data-[state=on]:text-foreground sm:flex-none"
          >
            {t('settings.appearance.themeSystem')}
          </ToggleGroupItem>
          <ToggleGroupItem
            value="light"
            className="flex-1 data-[state=on]:text-foreground sm:flex-none"
          >
            {t('settings.appearance.themeLight')}
          </ToggleGroupItem>
          <ToggleGroupItem
            value="dark"
            className="flex-1 data-[state=on]:text-foreground sm:flex-none"
          >
            {t('settings.appearance.themeDark')}
          </ToggleGroupItem>
        </ToggleGroup>
      </fieldset>

      <fieldset className="border-b border-border-soft py-4 last:border-0">
        <legend className="text-sm font-medium">
          {t('settings.appearance.density')}
        </legend>
        <p
          id="settings-density-description"
          className="mt-1 text-xs leading-relaxed text-muted-foreground"
        >
          {t('settings.appearance.densityDescription')}
        </p>
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={preferences.density}
          onValueChange={(value) => {
            if (value) setPreference('density', value as DensityPreference)
          }}
          aria-describedby="settings-density-description"
          aria-label={t('settings.appearance.density')}
          className="mt-3 w-full sm:w-fit"
        >
          <ToggleGroupItem
            value="compact"
            className="flex-1 data-[state=on]:text-foreground sm:flex-none"
          >
            {t('settings.appearance.densityCompact')}
          </ToggleGroupItem>
          <ToggleGroupItem
            value="comfortable"
            className="flex-1 data-[state=on]:text-foreground sm:flex-none"
          >
            {t('settings.appearance.densityComfortable')}
          </ToggleGroupItem>
        </ToggleGroup>
      </fieldset>

      <SettingRow
        id="settings-reduce-motion"
        label={t('settings.appearance.reduceMotion')}
        description={t('settings.appearance.reduceMotionDescription')}
      >
        <Switch
          id="settings-reduce-motion"
          checked={resolvedReducedMotion}
          onCheckedChange={(checked) =>
            setPreference('reduceMotion', checked ? 'reduce' : 'none')
          }
          aria-describedby="settings-reduce-motion-description"
        />
        <span className="text-xs text-muted-foreground" aria-live="polite">
          {resolvedReducedMotion
            ? t('settings.appearance.on')
            : t('settings.appearance.off')}
        </span>
        {preferences.reduceMotion !== 'system' ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setPreference('reduceMotion', 'system')}
          >
            {t('settings.appearance.followSystem')}
          </Button>
        ) : null}
      </SettingRow>
    </SettingsSection>
  )
}
