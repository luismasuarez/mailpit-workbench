import { expect, test } from '@playwright/test'
import { createMailpitApi, messageRow } from './support/mailpit'

/**
 * Real release E2E. It needs the fixture stack in `e2e/relay/docker-compose.yml`:
 * a source Mailpit with an SMTP relay configured and a sink Mailpit that
 * receives the released message. The rest of the suite never depends on it.
 *
 * Local: `e2e/relay/run.sh` (or the commands in `e2e/README.md`).
 * Without `E2E_RELAY=1` the spec is skipped.
 */
const RELAY_ENABLED = process.env.E2E_RELAY === '1'

const SOURCE_URL = process.env.RELAY_MAILPIT_URL ?? 'http://127.0.0.1:8027'
const SINK_URL = process.env.RELAY_SINK_URL ?? 'http://127.0.0.1:8028'

test.describe('release relay', () => {
  // The release dialog (recipients + relay summary + changes + notes) is taller
  // than the 720px default; the footer must be visible to submit it.
  test.use({ viewport: { width: 1280, height: 1000 } })

  test.skip(
    !RELAY_ENABLED,
    'Set E2E_RELAY=1 and start e2e/relay/docker-compose.yml to run the real release test.',
  )

  test('releases a message to the configured relay and the sink stores it', async ({
    page,
    request,
  }) => {
    const source = createMailpitApi(request, SOURCE_URL)
    const sink = createMailpitApi(request, SINK_URL)

    const suffix = `relay${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
    const projectTag = `wb.project.e2e-${suffix}`
    const subject = `E2E relay ${suffix}`
    const recipient = `${suffix}@example.test`

    const relay = await source.getWebUi()
    expect(
      relay.MessageRelay.Enabled,
      `Mailpit at ${SOURCE_URL} has no SMTP relay configured. Start e2e/relay/docker-compose.yml.`,
    ).toBe(true)

    try {
      await source.seed(projectTag, {
        subject,
        to: 'original-recipient@example.test',
        text: `Body that must survive the relay ${suffix}`,
      })

      await page.goto('/')
      await messageRow(page, subject).click()
      await page.getByRole('button', { name: 'More message actions' }).click()
      await page.getByRole('menuitem', { name: /^Release to SMTP/ }).click()

      const dialog = page.getByRole('dialog')
      await expect(
        dialog.getByRole('heading', { name: 'Release to a real SMTP server' }),
      ).toBeVisible()

      await dialog.getByLabel('Recipients').fill(recipient)
      await expect(dialog.getByText('1 valid recipient.')).toBeVisible()
      await dialog.getByRole('button', { name: 'Release', exact: true }).click()

      // The toast reports the relay from `/api/v1/webui` (for example relay:1025).
      await expect(
        page.getByText(`Accepted by ${relay.MessageRelay.SMTPServer}`, {
          exact: true,
        }),
      ).toBeVisible()

      // Release blocks until SMTP accepted the message; poll anyway so a slow
      // sink store never turns into a flaky failure.
      await expect
        .poll(
          async () => (await sink.search(`subject:${suffix}`)).messages_count,
          { timeout: 10_000 },
        )
        .toBe(1)

      const delivered = await sink.search(`subject:${suffix}`)
      const stored = await sink.getMessage(delivered.messages[0].ID)
      expect(stored.Subject).toBe(subject)
      expect(stored.Text).toContain(suffix)
    } finally {
      // Leftovers are still identifiable by the unique suffix if cleanup fails.
      try {
        await source.deleteByTag(projectTag)
      } catch (error) {
        console.warn('Could not clean up source Mailpit messages:', error)
      }
      try {
        await sink.deleteByQuery(`subject:${suffix}`)
      } catch (error) {
        console.warn('Could not clean up sink Mailpit messages:', error)
      }
    }
  })
})
