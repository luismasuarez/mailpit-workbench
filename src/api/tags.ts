import { jsonBody, request, requestVoid } from './http'

/** Returns every tag currently present in the Mailpit database. */
export function getTags(signal?: AbortSignal): Promise<string[]> {
  return request<string[]>(
    '/api/v1/tags',
    signal ? { signal } : undefined,
  ).then((tags) => (Array.isArray(tags) ? tags : []))
}

/**
 * Replaces the complete tag list of the selected messages. Mailpit does not
 * merge: callers must send the full list, including tags they want to keep.
 */
export function setMessageTags(ids: string[], tags: string[]): Promise<void> {
  return requestVoid('/api/v1/tags', {
    method: 'PUT',
    ...jsonBody({ IDs: ids, Tags: tags }),
  })
}

/** Renames a tag. Project tags must not be renamed from global settings. */
export function renameTag(tag: string, name: string): Promise<void> {
  return requestVoid(`/api/v1/tags/${encodeURIComponent(tag)}`, {
    method: 'PUT',
    ...jsonBody({ Name: name }),
  })
}

/** Deletes a tag; messages are kept and simply lose it. */
export function deleteTag(tag: string): Promise<void> {
  return requestVoid(`/api/v1/tags/${encodeURIComponent(tag)}`, {
    method: 'DELETE',
  })
}
