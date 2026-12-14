import { expect, test } from './support/fixtures'
import { messageRow } from './support/mailpit'

test.describe('release', () => {
  test('the release action is disabled with a reason when no relay is configured', async ({
    page,
    mailbox,
  }) => {
    const webUi = await mailbox.api.getWebUi()
    test.skip(
      webUi.MessageRelay.Enabled,
      'This Mailpit instance has a relay configured; the disabled path is not testable.',
    )

    const seeded = await mailbox.seed({
      subject: `E2E release ${mailbox.suffix}`,
      text: 'Release must stay disabled without a relay.',
    })

    await page.goto('/')
    await messageRow(page, seeded.subject).click()
    await page.getByRole('button', { name: 'More message actions' }).click()

    const release = page.getByRole('menuitem', { name: /^Release to SMTP/ })
    await expect(release).toBeVisible()
    await expect(release).toHaveAttribute('aria-disabled', 'true')
    await expect(release).toHaveAttribute(
      'title',
      'Relay not configured. Configure it in Settings › Delivery.',
    )
  })
})
