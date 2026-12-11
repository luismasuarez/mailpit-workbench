import { usePreferences } from '@/app/preferences-context'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { DensityPreference, ThemePreference } from '@/lib/prefs'
import { SettingRow } from '../components/SettingRow'
import { SettingsSection } from '../components/SettingsSection'

export function AppearanceSection() {
  const { preferences, resolvedReducedMotion, setPreference } = usePreferences()

  return (
    <SettingsSection
      title="Apariencia"
      description="Tema, densidad y movimiento de la interfaz."
      local
    >
      <fieldset className="border-b border-border-soft py-4 last:border-0">
        <legend className="text-sm font-medium">Tema</legend>
        <p
          id="settings-theme-description"
          className="mt-1 text-xs leading-relaxed text-muted-foreground"
        >
          Sistema sigue la preferencia del navegador.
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
          aria-label="Tema"
          className="mt-3 w-full sm:w-fit"
        >
          <ToggleGroupItem
            value="system"
            className="flex-1 data-[state=on]:text-foreground sm:flex-none"
          >
            Sistema
          </ToggleGroupItem>
          <ToggleGroupItem
            value="light"
            className="flex-1 data-[state=on]:text-foreground sm:flex-none"
          >
            Claro
          </ToggleGroupItem>
          <ToggleGroupItem
            value="dark"
            className="flex-1 data-[state=on]:text-foreground sm:flex-none"
          >
            Oscuro
          </ToggleGroupItem>
        </ToggleGroup>
      </fieldset>

      <fieldset className="border-b border-border-soft py-4 last:border-0">
        <legend className="text-sm font-medium">Densidad</legend>
        <p
          id="settings-density-description"
          className="mt-1 text-xs leading-relaxed text-muted-foreground"
        >
          Ajusta la altura de las filas de la bandeja.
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
          aria-label="Densidad"
          className="mt-3 w-full sm:w-fit"
        >
          <ToggleGroupItem
            value="compact"
            className="flex-1 data-[state=on]:text-foreground sm:flex-none"
          >
            Compacta
          </ToggleGroupItem>
          <ToggleGroupItem
            value="comfortable"
            className="flex-1 data-[state=on]:text-foreground sm:flex-none"
          >
            Cómoda
          </ToggleGroupItem>
        </ToggleGroup>
      </fieldset>

      <SettingRow
        id="settings-reduce-motion"
        label="Movimiento reducido"
        description="Reduce animaciones y transiciones de la interfaz."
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
          {resolvedReducedMotion ? 'Activado' : 'Desactivado'}
        </span>
        {preferences.reduceMotion !== 'system' ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setPreference('reduceMotion', 'system')}
          >
            Seguir sistema
          </Button>
        ) : null}
      </SettingRow>
    </SettingsSection>
  )
}
