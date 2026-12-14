import { expect, test } from './support/fixtures'
import {
  expectNoMessageRow,
  messageRow,
  projectLabel,
} from './support/mailpit'

test.describe('inbox', () => {
  test('shows a seeded message and filters by subject search', async ({
    page,
    mailbox,
  }) => {
    const searchToken = `token-${mailbox.suffix}`
    const matchingSubject = `E2E match ${searchToken}`
    const otherSubject = `E2E omit ${mailbox.suffix}`

    await mailbox.seed({
      subject: matchingSubject,
      text: 'A matching fixture for the subject search.',
    })
    await mailbox.seed({
      subject: otherSubject,
      text: 'A different fixture that must not match the search.',
    })

    await page.goto('/')

    await expect(messageRow(page, matchingSubject)).toBeVisible()
    await expect(messageRow(page, otherSubject)).toBeVisible()

    const search = page.getByRole('searchbox')
    await search.fill(searchToken)

    await expect(messageRow(page, matchingSubject)).toBeVisible()
    await expectNoMessageRow(page, otherSubject)

    await search.fill('')
    await expect(messageRow(page, otherSubject)).toBeVisible()
  })

  test('opens a message and renders metadata, headers and attachments', async ({
    page,
    mailbox,
  }) => {
    const subject = `E2E open ${mailbox.suffix}`
    const attachmentName = `e2e-${mailbox.suffix}.txt`
    const headerValue = `value-${mailbox.suffix}`

    const seeded = await mailbox.seed({
      subject,
      fromName: 'E2E Sender',
      text: 'Plain text body for the E2E inbox test.',
      html: '<p>HTML body for the E2E inbox test.</p>',
      headers: { 'X-E2E-Fixture': headerValue },
      attachments: [
        {
          filename: attachmentName,
          content: Buffer.from('e2e attachment content').toString('base64'),
          contentType: 'text/plain',
        },
      ],
    })

    await page.goto('/')
    await messageRow(page, subject).click()

    await expect(
      page.getByRole('heading', { level: 2, name: subject }),
    ).toBeVisible()

    // Metadata line: sender · date · size.
    const metadata = page.locator('header p').filter({ hasText: 'E2E Sender' })
    await expect(metadata).toHaveText(/E2E Sender · .+ · \d+(\.\d+)? (B|KB|MB)/)

    // The project badge from the seeded tag is shown in the message header.
    await expect(
      page.getByText(projectLabel(seeded.projectTag), { exact: true }).first(),
    ).toBeVisible()

    await page.getByRole('tab', { name: 'Headers' }).click()
    await expect(page.getByLabel('Filter headers')).toBeVisible()
    await expect(
      page.getByRole('cell', { name: /^X-E2e-Fixture$/i }),
    ).toBeVisible()
    await expect(
      page.getByRole('cell', { name: headerValue, exact: true }),
    ).toBeVisible()

    await page.getByRole('tab', { name: /^Attachments/ }).click()
    await expect(
      page.getByRole('button', { name: `Preview ${attachmentName}` }),
    ).toBeVisible()
    await expect(page.getByText(/^text\/plain · /)).toBeVisible()
  })
})
