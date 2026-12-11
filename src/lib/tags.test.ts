import { describe, expect, it } from 'vitest'
import {
  isProjectTag,
  PROJECT_TAG_PREFIX,
  projectTag,
  projectTagsFromCounts,
  tagColorIndex,
  tagLabel,
  UNASSIGNED,
} from './tags'

describe('tags', () => {
  it('detects project tags and leaves other tags alone', () => {
    expect(PROJECT_TAG_PREFIX).toBe('wb.project.')
    expect(isProjectTag('wb.project.tienda-online')).toBe(true)
    expect(isProjectTag('wb.env.dev')).toBe(false)
    expect(isProjectTag(UNASSIGNED)).toBe(false)
  })

  it('extracts the first project tag from a message', () => {
    expect(projectTag(['wb.env.dev', 'wb.project.tienda-online'])).toBe('wb.project.tienda-online')
    expect(projectTag(['wb.env.dev'])).toBeNull()
    expect(projectTag(null)).toBeNull()
    expect(projectTag([])).toBeNull()
  })

  it('formats a human label from a project slug', () => {
    expect(tagLabel('wb.project.tienda-online')).toBe('Tienda Online')
    expect(tagLabel('wb.project.banca_empresas')).toBe('Banca Empresas')
    expect(tagLabel('newsletter')).toBe('Newsletter')
    expect(tagLabel('wb.project.')).toBe('wb.project.')
  })

  it('keeps a stable color slot per tag', () => {
    expect(tagColorIndex('wb.project.tienda-online')).toBe(6)
    expect(tagColorIndex('wb.project.zeta')).toBe(1)
  })

  it('lists only project tags sorted by label', () => {
    const counts = {
      'wb.project.zeta': 1,
      'wb.project.alfa': 2,
      'wb.env.dev': 3,
    }

    expect(projectTagsFromCounts(counts)).toEqual(['wb.project.alfa', 'wb.project.zeta'])
    expect(projectTagsFromCounts(null)).toEqual([])
    expect(projectTagsFromCounts(undefined)).toEqual([])
  })
})
