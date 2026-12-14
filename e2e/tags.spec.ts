import { expect, test } from './support/fixtures'
import { escapeRegExp, messageRow, projectLabel } from './support/mailpit'

test.describe('tags and projects', () => {
  test('shows a project in the sidebar, filters by it and edits tags from the message', async ({
    page,
    mailbox,
  }) => {
    const alphaTag = `wb.project.${mailbox.suffix}-alpha`
    const betaTag = `wb.project.${mailbox.suffix}-beta`
    const companionTag = mailbox.suffix

    const alpha = await mailbox.api.seed(alphaTag, {
      subject: `E2E alpha ${mailbox.suffix}`,
      text: 'Message inside the alpha project.',
      tags: [companionTag],
    })
    mailbox.trackTag(alphaTag)
    mailbox.trackTag(companionTag)

    const beta = await mailbox.api.seed(betaTag, {
      subject: `E2E beta ${mailbox.suffix}`,
      text: 'Message inside the beta project.',
    })
    mailbox.trackTag(betaTag)

    const alphaLabel = projectLabel(alphaTag)
    await page.goto('/')

    const alphaSidebarItem = page.getByRole('button', {
      name: alphaLabel,
      exact: true,
    })
    await expect(alphaSidebarItem).toBeVisible()
    await alphaSidebarItem.click()

    await expect(page).toHaveURL(new RegExp(`tag=${escapeRegExp(alphaTag)}`))
    await expect(messageRow(page, alpha.subject)).toBeVisible()
    await expect(messageRow(page, beta.subject)).toHaveCount(0)

    await messageRow(page, alpha.subject).click()
    await page.getByRole('button', { name: 'More message actions' }).click()
    await page.getByRole('menuitem', { name: 'Inspector' }).click()

    const inspector = page.getByRole('dialog')
    await expect(
      inspector.getByRole('heading', { name: 'Inspector' }),
    ).toBeVisible()
    await expect(
      inspector.getByRole('button', { name: `Remove tag ${companionTag}` }),
    ).toBeVisible()

    const addedTag = `e2e-added-${mailbox.suffix}`
    await inspector.getByLabel('Add tag').fill(addedTag)
    await inspector.getByLabel('Add tag').press('Enter')
    await expect(
      inspector.getByRole('button', { name: `Remove tag ${addedTag}` }),
    ).toBeVisible()
    await expect
      .poll(async () => (await mailbox.api.getMessage(alpha.id)).Tags)
      .toContain(addedTag)

    await inspector.getByRole('button', { name: `Remove tag ${addedTag}` }).click()
    await expect
      .poll(async () => (await mailbox.api.getMessage(alpha.id)).Tags)
      .not.toContain(addedTag)

    await inspector
      .getByRole('button', { name: `Remove tag ${companionTag}` })
      .click()
    await expect
      .poll(async () => (await mailbox.api.getMessage(alpha.id)).Tags)
      .not.toContain(companionTag)
  })
})
