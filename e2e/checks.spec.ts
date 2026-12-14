import { expect, test } from './support/fixtures'
import { messageRow } from './support/mailpit'

test.describe('checks', () => {
  test('renders the local HTML compatibility report without external requests', async ({
    page,
    mailbox,
  }) => {
    const seeded = await mailbox.seed({
      subject: `E2E checks ${mailbox.suffix}`,
      text: 'Checks fixture with an HTML part.',
      html: '<p style="background: linear-gradient(red, blue)">Checks fixture</p>',
    })

    const externalRequests: string[] = []
    page.on('request', (request) => {
      const url = new URL(request.url())
      const local =
        url.protocol === 'data:' ||
        url.protocol === 'blob:' ||
        url.protocol === 'about:' ||
        url.hostname === '127.0.0.1' ||
        url.hostname === 'localhost'
      if (!local) externalRequests.push(url.href)
    })

    await page.goto('/')
    await messageRow(page, seeded.subject).click()
    await page.getByRole('tab', { name: 'Checks' }).click()

    await expect(page.getByRole('tab', { name: 'HTML' })).toBeVisible()
    await expect(page.getByText('HTML compatibility')).toBeVisible()
    await expect(
      page.getByRole('heading', { name: /^Warnings \(\d+\)$/ }),
    ).toBeVisible()

    expect(externalRequests).toEqual([])
  })
})
