import { test as base, type APIRequestContext } from '@playwright/test'
import {
  createMailpitApi,
  type MailpitApi,
  type SeedMessageInput,
  type SeededMessage,
} from './mailpit'

export interface TestMailbox {
  /** Unique per test; also used as the `e2e-*` companion tag. */
  suffix: string
  /** Default project tag: `wb.project.e2e-<suffix>`. */
  projectTag: string
  api: MailpitApi
  seed(input: SeedMessageInput): Promise<SeededMessage>
  /** Register a tag (for example, one set through the composer) for cleanup. */
  trackTag(tag: string): void
}

interface MailboxFixtures {
  mailbox: TestMailbox
}

let sequence = 0

function uniqueSuffix(): string {
  sequence += 1
  const stamp = Date.now().toString(36)
  const random = Math.random().toString(36).slice(2, 7)
  return `e2e-${stamp}-${sequence}-${random}`
}

function createMailbox(request: APIRequestContext): {
  mailbox: TestMailbox
  cleanupTags: Set<string>
} {
  const suffix = uniqueSuffix()
  const projectTag = `wb.project.${suffix}`
  const cleanupTags = new Set<string>([projectTag])
  const api = createMailpitApi(request)

  return {
    cleanupTags,
    mailbox: {
      suffix,
      projectTag,
      api,
      trackTag(tag) {
        cleanupTags.add(tag)
      },
      async seed(input) {
        const seeded = await api.seed(projectTag, input)
        for (const tag of seeded.tags) cleanupTags.add(tag)
        return seeded
      },
    },
  }
}

/**
 * Extends Playwright's test with a Mailpit fixture. Every tag touched by the
 * test is deleted after it finishes, even when an assertion fails, so parallel
 * runs never depend on a clean previous state.
 */
export const test = base.extend<MailboxFixtures>({
  mailbox: async ({ request }, provide) => {
    const { mailbox, cleanupTags } = createMailbox(request)

    await provide(mailbox)

    for (const tag of cleanupTags) {
      try {
        await mailbox.api.deleteByTag(tag)
      } catch (error) {
        // A failed cleanup must not hide the test result; orphaned messages
        // are still identifiable by their unique `e2e-*` tags.
        console.warn(`Could not delete messages tagged ${tag}:`, error)
      }
    }
  },
})

export { expect } from '@playwright/test'
