export interface MarkReadOnOpenDecision {
  markReadOnOpen: boolean
  read: boolean
}

/** Whether opening a message should trigger the automatic read mutation. */
export function shouldMarkReadOnOpen({
  markReadOnOpen,
  read,
}: MarkReadOnOpenDecision): boolean {
  return markReadOnOpen && !read
}
