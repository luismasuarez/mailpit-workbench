import { useMemo } from 'react'
import { usePreferences } from '@/app/preferences-context'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import {
  getTimeZoneOptions,
  PAGE_SIZE_OPTIONS,
  type PageSize,
} from '@/lib/prefs'
import { SettingRow } from '../components/SettingRow'
import { SettingsSection } from '../components/SettingsSection'

export function MailboxSection() {
  const { preferences, setPreference } = usePreferences()
  const timeZones = useMemo(
    () => getTimeZoneOptions(preferences.timeZone),
    [preferences.timeZone],
  )

  return (
    <SettingsSection
      title="Bandeja"
      description="Cómo se muestran y abren los mensajes."
      local
    >
      <SettingRow
        id="settings-page-size"
        label="Filas por página"
        description="Se usa como valor por defecto cuando la URL no fija uno."
      >
        <Select
          value={String(preferences.pageSize)}
          onValueChange={(value) =>
            setPreference('pageSize', Number(value) as PageSize)
          }
        >
          <SelectTrigger
            id="settings-page-size"
            aria-describedby="settings-page-size-description"
            className="w-full sm:w-[140px]"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PAGE_SIZE_OPTIONS.map((size) => (
              <SelectItem key={size} value={String(size)}>
                {size}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </SettingRow>

      <SettingRow
        id="settings-mark-read"
        label="Marcar como leído al abrir"
        description="Si está apagado, abrir un mensaje no cambia su estado."
      >
        <Switch
          id="settings-mark-read"
          checked={preferences.markReadOnOpen}
          onCheckedChange={(checked) =>
            setPreference('markReadOnOpen', checked)
          }
          aria-describedby="settings-mark-read-description"
        />
      </SettingRow>

      <SettingRow
        id="settings-time-zone"
        label="Zona horaria"
        description="Se usa en la búsqueda y en las fechas mostradas."
      >
        <Select
          value={preferences.timeZone}
          onValueChange={(value) => setPreference('timeZone', value)}
        >
          <SelectTrigger
            id="settings-time-zone"
            aria-describedby="settings-time-zone-description"
            className="w-full sm:w-[240px]"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {timeZones.map((zone) => (
              <SelectItem key={zone} value={zone}>
                {zone}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </SettingRow>
    </SettingsSection>
  )
}
