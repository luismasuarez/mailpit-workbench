#!/usr/bin/env node
/**
 * Records the short product demo published with the README:
 *
 *   docs/demo/workbench-demo.mp4
 *   docs/demo/workbench-demo-poster.jpg
 *
 * It drives the real app against a real Mailpit instance, seeds five tagged
 * messages through the Mailpit API and removes them again in `finally`.
 *
 * Requirements: Mailpit on :8025, Vite on :5173, system Google Chrome (or
 * PLAYWRIGHT_CHROMIUM_EXECUTABLE) and ffmpeg/ffprobe on PATH. No extra npm
 * dependencies; Playwright is already a devDependency.
 *
 * Usage: pnpm demo:record
 */

import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { promisify } from 'node:util'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { chromium } from '@playwright/test'

const run = promisify(execFile)
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

const APP_URL = process.env.DEMO_APP_URL ?? 'http://127.0.0.1:5173'
const MAILPIT_URL = process.env.DEMO_MAILPIT_URL ?? 'http://127.0.0.1:8025'
const OUT_DIR = resolve('docs/demo')
const VIDEO_PATH = join(OUT_DIR, 'workbench-demo.mp4')
const POSTER_PATH = join(OUT_DIR, 'workbench-demo-poster.jpg')

const PROJECT_TAG = 'wb.project.demo-workbench'
const COMPANION_TAGS = [
  'demo-design',
  'demo-billing',
  'demo-release',
  'demo-security',
  'demo-newsletter',
]
const ALL_TAGS = [PROJECT_TAG, ...COMPANION_TAGS]

const VIEWPORT = { width: 1280, height: 800 }
const MIN_TRIM_START = 0.8
const FADE_SECONDS = 0.4

function fail(message) {
  console.error(`\n✖ ${message}\n`)
  process.exit(1)
}

async function requireHttp(url, label, hint) {
  try {
    const response = await fetch(url)
    if (!response.ok) throw new Error(`HTTP ${response.status()}`)
    return response
  } catch (error) {
    fail(
      `${label} is not responding at ${url} (${error.message}).\n  ${hint}\n` +
        '  Start it, then run `pnpm demo:record` again.',
    )
  }
}

function base64(text) {
  return Buffer.from(text, 'utf8').toString('base64')
}

const messages = [
  {
    tag: 'demo-design',
    from: 'Maya Chen <maya@example.com>',
    subject: 'Design review: onboarding flow',
    headers: {
      'X-Workbench-Demo': 'design-review',
      'List-Unsubscribe': '<mailto:unsubscribe@example.com>',
    },
    html: `<!doctype html>
<html><body style="margin:0;background:#f6f5f2;font-family:Georgia,serif;color:#1d1d1f">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f5f2">
    <tr><td align="center" style="padding:32px 16px">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:14px;padding:32px">
        <tr><td>
          <p style="margin:0 0 8px;font-family:Arial,sans-serif;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#8a6c4a">Product design</p>
          <h1 style="margin:0 0 16px;font-size:28px;line-height:1.2">Onboarding flow, round two</h1>
          <p style="margin:0 0 16px;font-size:16px;line-height:1.55">Hi team — the revised onboarding is ready for review. The progress rail now adapts to the workspace size, and the empty state no longer competes with the primary action.</p>
          <p style="margin:0 0 24px;font-size:16px;line-height:1.55">Two open questions: should we keep the sample inbox pre-filled, and do we need a skip link on step two?</p>
          <table role="presentation" cellpadding="0" cellspacing="0" style="background:linear-gradient(135deg,#1f2937,#4b5563);border-radius:10px">
            <tr><td style="padding:14px 22px">
              <a href="https://example.com/review" style="color:#ffffff;font-family:Arial,sans-serif;font-size:14px;text-decoration:none">Open the review deck</a>
            </td></tr>
          </table>
          <p style="margin:28px 0 0;font-size:13px;color:#6b7280">Maya · Design</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`,
    text: 'The revised onboarding is ready for review. Two open questions: sample inbox pre-filled, and a skip link on step two?',
  },
  {
    tag: 'demo-billing',
    from: 'Billing <billing@example.com>',
    subject: 'Invoice #2041 for March',
    attachments: [
      {
        filename: 'invoice-2041.txt',
        contentType: 'text/plain',
        content: base64(
          [
            'MAILPIT WORKBENCH — INVOICE 2041',
            '',
            'Plan: Team (annual)',
            'Amount: $240.00',
            'Status: Paid',
            '',
            'This attachment is part of the recorded product demo.',
          ].join('\n'),
        ),
      },
      {
        filename: 'statement-march.csv',
        contentType: 'text/csv',
        content: base64(
          ['period,plan,amount,status', '2026-03,team-annual,240.00,paid'].join('\n'),
        ),
      },
    ],
    html: `<!doctype html>
<html><body style="margin:0;background:#f7f7f5;font-family:Arial,Helvetica,sans-serif;color:#1f2937">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f7f5">
    <tr><td align="center" style="padding:32px 16px">
      <table role="presentation" width="520" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;padding:28px">
        <tr><td>
          <p style="margin:0;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#9ca3af">Invoice 2041</p>
          <h1 style="margin:8px 0 20px;font-size:26px;line-height:1.2">March statement</h1>
          <p style="margin:0 0 20px;font-size:15px;line-height:1.6">Thanks for using the Team plan. The annual invoice for this workspace is attached to this message.</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;border-top:1px solid #e5e7eb">
            <tr><td style="padding:10px 0;color:#6b7280">Plan</td><td align="right" style="padding:10px 0">Team · annual</td></tr>
            <tr><td style="padding:10px 0;color:#6b7280">Amount</td><td align="right" style="padding:10px 0;font-weight:bold">$240.00</td></tr>
            <tr><td style="padding:10px 0;color:#6b7280">Status</td><td align="right" style="padding:10px 0;color:#047857">Paid</td></tr>
          </table>
          <p style="margin:24px 0 0;font-size:13px;color:#6b7280">Billing · example.com</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`,
    text: 'Your March invoice is attached. Amount: $240.00. Status: paid.',
  },
  {
    tag: 'demo-release',
    from: 'Workbench Releases <release@example.com>',
    subject: 'Release notes for v1.4',
    text: 'Highlights: project filters in the sidebar, header inspection, attachment previews and the HTML compatibility report.',
  },
  {
    tag: 'demo-security',
    from: 'Security <security@example.com>',
    subject: 'New sign-in from a local device',
    text: 'A new sign-in was recorded for your account from Mailpit Workbench on this machine. If this was you, no action is needed.',
  },
  {
    tag: 'demo-newsletter',
    from: 'Product Weekly <digest@example.com>',
    subject: 'Weekly digest: five inbox patterns',
    text: 'This week: grouping by project, keeping unread state honest, and why attachment previews belong next to the mail body.',
  },
]

async function deleteTag(tag) {
  const query = new URLSearchParams({ query: `tag:${tag}` })
  const response = await fetch(`${MAILPIT_URL}/api/v1/search?${query}`, {
    method: 'DELETE',
  })
  if (!response.ok) {
    throw new Error(
      `Could not delete messages tagged ${tag}: HTTP ${response.status()}`,
    )
  }
}

async function cleanup() {
  let failed = false
  for (const tag of ALL_TAGS) {
    try {
      await deleteTag(tag)
    } catch (error) {
      failed = true
      console.warn(`! ${error.message}`)
    }
  }
  return !failed
}

async function resetDemoUnread() {
  const response = await fetch(`${MAILPIT_URL}/api/v1/messages`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ Search: `tag:${PROJECT_TAG}`, Read: false }),
  })
  if (!response.ok) {
    throw new Error(`Could not reset demo read state: HTTP ${response.status()}`)
  }
}

async function seed(message) {
  const response = await fetch(`${MAILPIT_URL}/api/v1/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      From: { Email: message.from.replace(/.*<|>.*/g, ''), Name: message.from.split(' <')[0] },
      To: [{ Email: 'demo@example.com', Name: 'Workbench Demo' }],
      Subject: message.subject,
      Text: message.text,
      ...(message.html ? { HTML: message.html } : {}),
      Tags: [PROJECT_TAG, message.tag],
      ...(message.headers ? { Headers: message.headers } : {}),
      ...(message.attachments ? { Attachments: message.attachments } : {}),
    }),
  })
  if (!response.ok) {
    throw new Error(
      `Could not seed "${message.subject}": HTTP ${response.status()} ${await response.text()}`,
    )
  }
}

/** A visible cursor: Playwright's screencast does not paint the real one. */
const CURSOR_INIT = () => {
  const install = () => {
    if (document.getElementById('wb-demo-cursor')) return

    const cursor = document.createElement('div')
    cursor.id = 'wb-demo-cursor'
    Object.assign(cursor.style, {
      position: 'fixed',
      top: '0',
      left: '0',
      width: '18px',
      height: '24px',
      zIndex: '2147483647',
      pointerEvents: 'none',
      transform: 'translate(-40px, -40px)',
      transition: 'transform 70ms linear',
      filter: 'drop-shadow(0 1px 2px rgba(0,0,0,.35))',
    })
    cursor.innerHTML = `<svg width="18" height="24" viewBox="0 0 18 24" xmlns="http://www.w3.org/2000/svg">
      <path d="M1 1 L1 19 L5.6 14.6 L8.9 22.4 L12.2 21 L8.9 13.3 L15.3 13.3 Z"
        fill="#ffffff" stroke="#111827" stroke-width="1.4" stroke-linejoin="round"/>
    </svg>`
    document.documentElement.appendChild(cursor)

    window.addEventListener(
      'mousemove',
      (event) => {
        cursor.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`
      },
      { passive: true },
    )

    window.addEventListener(
      'mousedown',
      () => {
        cursor.style.transition = 'transform 70ms linear'
        cursor.style.scale = '0.85'
      },
      { passive: true },
    )
    window.addEventListener(
      'mouseup',
      () => {
        cursor.style.scale = '1'
      },
      { passive: true },
    )
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', install, { once: true })
  } else {
    install()
  }
}

let cursor = { x: 640, y: 420 }

async function moveTo(page, locator, { offsetX = 0, offsetY = 0 } = {}) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('Cannot point at an element without a box')
  const targetX = box.x + box.width / 2 + offsetX
  const targetY = box.y + box.height / 2 + offsetY
  const startX = cursor.x
  const startY = cursor.y
  const steps = 8
  for (let step = 1; step <= steps; step += 1) {
    const ratio = step / steps
    const eased = 1 - Math.pow(1 - ratio, 2.2)
    await page.mouse.move(
      Math.round(startX + (targetX - startX) * eased),
      Math.round(startY + (targetY - startY) * eased),
    )
    await sleep(8)
  }
  cursor = { x: targetX, y: targetY }
}

async function click(page, locator, { dwell = 140, ...options } = {}) {
  await moveTo(page, locator, options)
  await sleep(dwell)
  await page.mouse.down()
  await sleep(70)
  await page.mouse.up()
}

async function wheel(page, deltaY) {
  await page.mouse.wheel(0, deltaY)
  await sleep(420)
}

function row(page, subject) {
  return page.locator('.wb-message-row').filter({ hasText: subject })
}

/**
 * Compiles the lazy composer and Checks chunks and fetches the message detail
 * once before recording. Vite's first transform can take seconds, and that
 * latency would otherwise show up as a skeleton frame in the demo.
 */
async function warmUp() {
  const executable = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
  const browser = await chromium.launch(
    executable
      ? { executablePath: executable }
      : { channel: 'chrome' },
  )
  const context = await browser.newContext({
    viewport: VIEWPORT,
    locale: 'en-US',
    timezoneId: 'UTC',
    colorScheme: 'light',
  })
  try {
    const page = await context.newPage()
    await page.goto(APP_URL, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.wb-message-row', { timeout: 15_000 })
    await page
      .locator('.wb-message-row')
      .filter({ hasText: 'Design review: onboarding flow' })
      .click()
    await page.getByRole('tab', { name: 'Checks' }).click()
    await page.getByText('HTML compatibility', { exact: true }).waitFor({
      timeout: 20_000,
    })
    await page.getByRole('button', { name: 'New message' }).click()
    await page
      .getByRole('dialog')
      .getByText('New message')
      .first()
      .waitFor({ timeout: 20_000 })
  } finally {
    await context.close()
    await browser.close()
  }
  await resetDemoUnread()
}

async function record() {
  const videoDir = mkdtempSync(join(tmpdir(), 'mailpit-demo-'))
  const posterSource = join(videoDir, 'poster.png')
  const executable = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
  if (executable && !existsSync(executable)) {
    fail(`PLAYWRIGHT_CHROMIUM_EXECUTABLE does not exist: ${executable}`)
  }

  const browser = await chromium.launch(
    executable
      ? { executablePath: executable }
      : { channel: 'chrome' },
  )

  const context = await browser.newContext({
    viewport: VIEWPORT,
    screen: VIEWPORT,
    deviceScaleFactor: 1,
    locale: 'en-US',
    timezoneId: 'UTC',
    colorScheme: 'light',
    recordVideo: { dir: videoDir, size: VIEWPORT },
  })

  await context.addInitScript(CURSOR_INIT)
  const page = await context.newPage()
  const pageCreatedAt = Date.now()
  const video = page.video()

  let webm = null
  let trimStart = MIN_TRIM_START
  try {
    await page.goto(APP_URL, { waitUntil: 'domcontentloaded' })
    await page.evaluate(() => document.fonts.ready)
    await page.waitForSelector('.wb-message-row', { timeout: 15_000 })
    // Vite compiles these lazy chunks on first request. Fetch them once so the
    // recording never shows their Suspense skeletons.
    await page.evaluate(async () => {
      const modules = [
        '/src/features/composer/CreateMessageSheet.tsx',
        '/src/features/mailbox/components/ChecksTab.tsx',
      ]
      await Promise.all(
        modules.map((path) => import(path).catch(() => undefined)),
      )
    })
    await page.waitForTimeout(500)

    // Mount the lazy composer once and close it. The sheet stays mounted, so
    // the real opening later is immediate; this warm-up is trimmed out.
    await page.getByRole('button', { name: 'New message' }).click()
    const warmSheet = page.getByRole('dialog')
    await warmSheet.getByText('New message').first().waitFor({ timeout: 20_000 })
    await warmSheet.getByRole('button', { name: 'Close' }).click()
    await warmSheet.waitFor({ state: 'hidden' })
    await page.waitForTimeout(400)
    trimStart = Math.max(
      MIN_TRIM_START,
      (Date.now() - pageCreatedAt) / 1000 - 0.1,
    )
    await page.mouse.move(640, 420)
    cursor = { x: 640, y: 420 }

    // 1. Inbox overview: hover the list and scroll through the seeded rows.
    const firstRow = page.locator('.wb-message-row').first()
    await moveTo(page, firstRow, { offsetY: -10 })
    await sleep(500)
    await wheel(page, 220)
    await sleep(250)

    // 2. Filter by project from the sidebar.
    const project = page.getByRole('button', {
      name: 'Demo Workbench',
      exact: true,
    })
    await click(page, project)
    await page.waitForTimeout(700)

    // 3. Open the message that carries the attachment.
    const invoice = row(page, 'Invoice #2041')
    await moveTo(page, invoice, { offsetX: -120 })
    await sleep(350)
    await click(page, invoice)
    await page.getByRole('heading', { level: 2, name: /Invoice #2041/ }).waitFor()
    await page.waitForTimeout(700)

    // 4. Headers tab.
    await click(page, page.getByRole('tab', { name: 'Headers' }))
    await page.waitForTimeout(500)
    await moveTo(page, page.getByLabel('Filter headers'), { offsetY: 6 })
    await sleep(200)

    // 5. Attachments tab.
    await click(page, page.getByRole('tab', { name: /^Attachments/ }))
    await page.waitForTimeout(600)
    await moveTo(page, page.getByText('invoice-2041.txt').first())
    await sleep(250)

    // 6. Back to the mailbox, then open and close the composer without sending.
    await page.keyboard.press('Escape')
    await page.waitForTimeout(500)
    await click(page, page.getByRole('button', { name: 'New message' }), { dwell: 900 })
    const sheet = page.getByRole('dialog')
    await sheet.getByText('New message').first().waitFor()
    await page.waitForTimeout(400)
    await moveTo(page, sheet.getByLabel('Subject', { exact: true }))
    await sleep(200)
    await page.mouse.wheel(0, 180)
    await sleep(250)
    await click(page, sheet.getByRole('button', { name: 'Close' }))
    await page.waitForTimeout(400)

    // 7. Checks on the HTML message.
    const design = row(page, 'Design review: onboarding flow')
    await click(page, design, { offsetX: -100 })
    await page.getByRole('heading', { level: 2, name: /Design review/ }).waitFor()
    await click(page, page.getByRole('tab', { name: 'Preview' }))
    await page.waitForTimeout(900)
    await page.screenshot({ path: posterSource })
    await page.waitForTimeout(700)
    await click(page, page.getByRole('tab', { name: 'Checks' }))
    await page.getByText('HTML compatibility', { exact: true }).waitFor()
    await page.waitForTimeout(400)
    await moveTo(page, page.getByText('HTML compatibility', { exact: true }))
    await sleep(1600)
  } finally {
    try {
      webm = await video.path()
    } catch {
      webm = null
    }
    await context.close()
    await browser.close()
  }

  if (!webm || !existsSync(webm)) {
    rmSync(videoDir, { recursive: true, force: true })
    throw new Error('Playwright did not produce a video recording')
  }
  return { webm, videoDir, posterSource, trimStart }
}

async function encode(webm, posterSource, trimStart) {
  mkdirSync(OUT_DIR, { recursive: true })

  await run('ffmpeg', [
    '-y',
    '-ss',
    String(trimStart),
    '-i',
    webm,
    '-an',
    '-vf',
    `fade=t=in:st=0:d=${FADE_SECONDS},format=yuv420p`,
    '-c:v',
    'libx264',
    '-preset',
    'slow',
    '-crf',
    '28',
    '-profile:v',
    'high',
    '-level',
    '4.0',
    '-movflags',
    '+faststart',
    VIDEO_PATH,
  ])

  await run('ffmpeg', [
    '-y',
    '-i',
    posterSource,
    '-frames:v',
    '1',
    '-q:v',
    '3',
    POSTER_PATH,
  ])
}

async function probe(file) {
  const { stdout } = await run('ffprobe', [
    '-v',
    'error',
    '-select_streams',
    'v:0',
    '-show_entries',
    'stream=codec_name,width,height,pix_fmt:format=duration,size',
    '-of',
    'json',
    file,
  ])
  const data = JSON.parse(stdout)
  const stream = data.streams?.[0] ?? {}
  return {
    codec: stream.codec_name,
    width: stream.width,
    height: stream.height,
    pixFmt: stream.pix_fmt,
    duration: Number(data.format?.duration ?? 0),
    size: Number(data.format?.size ?? 0),
  }
}

async function main() {
  await requireHttp(
    APP_URL,
    'The workbench',
    'Run `pnpm dev --host 127.0.0.1 --port 5173`.',
  )
  await requireHttp(
    `${MAILPIT_URL}/api/v1/messages?limit=1`,
    'Mailpit',
    'Run `docker compose up -d mailpit`.',
  )

  for (const tool of ['ffmpeg', 'ffprobe']) {
    try {
      await run(tool, ['-version'])
    } catch {
      fail(`${tool} is not available on PATH`)
    }
  }

  console.log('→ Cleaning previous demo messages')
  await cleanup()

  let recording = null
  try {
    console.log('→ Seeding demo messages')
    for (const message of messages) await seed(message)

    console.log('→ Warming the lazy bundles')
    await warmUp()

    console.log('→ Recording (about 25 s)')
    recording = await record()

    console.log('→ Encoding MP4 (H.264, yuv420p, CRF 28)')
    await encode(recording.webm, recording.posterSource, recording.trimStart)

    const mp4 = await probe(VIDEO_PATH)
    const posterSize = statSync(POSTER_PATH).size
    const mp4Size = statSync(VIDEO_PATH).size

    console.log('\nDemo output')
    console.log(`  ${VIDEO_PATH}`)
    console.log(
      `    ${(mp4Size / 1024 / 1024).toFixed(2)} MB · ${mp4.duration.toFixed(2)} s · ${mp4.width}×${mp4.height} · ${mp4.codec} · ${mp4.pixFmt}`,
    )
    console.log(`  ${POSTER_PATH}`)
    console.log(`    ${(posterSize / 1024).toFixed(0)} KB`)

    const problems = []
    if (mp4.codec !== 'h264') problems.push(`codec is ${mp4.codec}, expected h264`)
    if (mp4.width !== VIEWPORT.width || mp4.height !== VIEWPORT.height) {
      problems.push(
        `resolution is ${mp4.width}×${mp4.height}, expected ${VIEWPORT.width}×${VIEWPORT.height}`,
      )
    }
    if (mp4.duration < 15 || mp4.duration > 40) {
      problems.push(`duration is ${mp4.duration.toFixed(1)} s, expected 15–40 s`)
    }
    if (mp4.pixFmt !== 'yuv420p') problems.push(`pixel format is ${mp4.pixFmt}`)
    if (mp4Size >= 6 * 1024 * 1024) problems.push('MP4 is 6 MB or larger')
    if (posterSize >= 500 * 1024) problems.push('poster is 500 KB or larger')
    if (problems.length > 0) {
      throw new Error(`Demo checks failed:\n  - ${problems.join('\n  - ')}`)
    }
  } finally {
    if (recording && process.env.DEMO_KEEP_RAW !== '1') {
      rmSync(recording.videoDir, { recursive: true, force: true })
    } else if (recording) {
      console.log(`→ Raw recording kept at ${recording.videoDir}`)
    }
    console.log('→ Removing demo messages')
    const clean = await cleanup()
    if (!clean) console.warn('! Some demo messages may remain in Mailpit')
  }
}

main().catch((error) => {
  console.error(`\n✖ ${error.message}\n`)
  process.exit(1)
})
