import { expect, test } from './support/fixtures'
import { messageRow } from './support/mailpit'

test.describe('live updates', () => {
  test('a message sent through the API appears without reloading the page', async ({
    page,
    mailbox,
  }) => {
    await page.goto('/')

    // The sidebar footer switches to "live" once the Mailpit WebSocket opens.
    await expect(page.getByText(/·\s*live/)).toBeVisible()

    let navigations = 0
    page.on('framenavigated', () => {
      navigations += 1
    })

    const subject = `E2E live ${mailbox.suffix}`
    const navigationsBeforeSend = navigations
    await mailbox.seed({
      subject,
      text: 'This message is created after the page has loaded.',
    })

    await expect(messageRow(page, subject)).toBeVisible({ timeout: 10_000 })
    expect(navigations).toBe(navigationsBeforeSend)
  })
})
