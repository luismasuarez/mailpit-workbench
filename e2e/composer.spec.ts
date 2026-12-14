import { expect, test } from './support/fixtures'

test.describe('composer', () => {
  test('creates a message and the API stores it with the expected fields', async ({
    page,
    mailbox,
  }) => {
    const tag = mailbox.suffix
    const subject = `E2E composer ${mailbox.suffix}`
    const to = 'composer-recipient@example.test'
    mailbox.trackTag(tag)

    await page.goto('/')
    await page.getByRole('button', { name: 'New message' }).click()

    const sheet = page.getByRole('dialog')
    await expect(sheet.getByText('New message')).toBeVisible()

    await sheet.getByLabel('From', { exact: true }).fill('composer-sender@example.test')
    await sheet.getByLabel('To', { exact: true }).fill(to)
    await sheet.getByLabel('To', { exact: true }).press('Enter')
    await expect(sheet.getByText(to, { exact: true })).toBeVisible()

    await sheet.getByLabel('Subject', { exact: true }).fill(subject)
    await sheet
      .getByRole('textbox', { name: 'Text', exact: true })
      .fill('Body created from the Playwright E2E composer.')
    await sheet.getByLabel('Other tags', { exact: true }).fill(tag)
    await sheet.getByLabel('Other tags', { exact: true }).press('Enter')

    await sheet.getByRole('button', { name: 'Create message' }).click()
    await expect(page.getByText('Message created')).toBeVisible()

    await expect
      .poll(async () => {
        const result = await mailbox.api.search(`tag:${tag}`)
        return result.messages_count
      })
      .toBe(1)

    const result = await mailbox.api.search(`tag:${tag}`)
    const stored = result.messages[0]
    expect(stored.Subject).toBe(subject)
    expect(stored.To[0]?.Address).toBe(to)
    expect(stored.Tags).toContain(tag)
  })
})
