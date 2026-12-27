import { useEffect, useMemo, useState } from 'react'
import { useI18n } from '@/app/i18n-context'
import { usePreferences } from '@/app/preferences-context'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import {
  notificationPermissionState,
  requestNotificationPermission,
  type NotificationState,
} from '@/lib/browserNotifications'
import {
  getTimeZoneOptions,
  PAGE_SIZE_OPTIONS,
  type PageSize,
} from '@/lib/prefs'
import { SettingRow } from '../components/SettingRow'
import { SettingsSection } from '../components/SettingsSection'

export function MailboxSection() {
  const { t } = useI18n()
  const { preferences, setPreference } = usePreferences()
  const timeZones = useMemo(
    () => getTimeZoneOptions(preferences.timeZone),
    [preferences.timeZone],
  )
  const [notificationPermission, setNotificationPermission] =
    useState<NotificationState>(() => notificationPermissionState())

  useEffect(() => {
    const refresh = () => setNotificationPermission(notificationPermissionState())
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [])

  const enableNotifications = async () => {
    const next = await requestNotificationPermission()
    setNotificationPermission(next)
    if (next === 'granted') setPreference('browserNotifications', true)
  }

  return (
    <SettingsSection
      title={t('settings.section.mailbox')}
      description={t('settings.mailbox.description')}
      local
    >
      <SettingRow
        id="settings-page-size"
        label={t('settings.mailbox.pageSize')}
        description={t('settings.mailbox.pageSizeDescription')}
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
        label={t('settings.mailbox.markRead')}
        description={t('settings.mailbox.markReadDescription')}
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
        id="settings-browser-notifications"
        label={t('settings.mailbox.notifications')}
        description={t('settings.mailbox.notificationsDescription')}
      >
        {notificationPermission === 'unsupported' ? (
          <p
            role="status"
            className="max-w-[280px] text-xs text-muted-foreground"
          >
            {t('settings.mailbox.notificationsUnsupported')}
          </p>
        ) : notificationPermission === 'insecure' ? (
          <p
            role="status"
            className="max-w-[280px] text-xs text-muted-foreground"
          >
            {t('settings.mailbox.notificationsInsecure')}
          </p>
        ) : notificationPermission === 'denied' ? (
          <p
            role="status"
            className="max-w-[280px] text-xs text-muted-foreground"
          >
            {t('settings.mailbox.notificationsDenied')}
          </p>
        ) : notificationPermission === 'granted' ? (
          <>
            <Switch
              id="settings-browser-notifications"
              checked={preferences.browserNotifications}
              onCheckedChange={(checked) =>
                setPreference('browserNotifications', checked)
              }
              aria-describedby="settings-browser-notifications-description"
            />
            <span className="text-xs text-muted-foreground" aria-live="polite">
              {preferences.browserNotifications
                ? t('settings.appearance.on')
                : t('settings.appearance.off')}
            </span>
          </>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void enableNotifications()}
          >
            {t('settings.mailbox.notificationsEnable')}
          </Button>
        )}
      </SettingRow>

      <SettingRow
        id="settings-time-zone"
        label={t('settings.mailbox.timeZone')}
        description={t('settings.mailbox.timeZoneDescription')}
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
