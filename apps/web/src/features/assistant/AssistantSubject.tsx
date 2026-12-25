import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { AgentContext } from '@promethee/api-client'

/**
 * What the assistant is about (ADR 0006, T4): the lesson or the project a
 * page shows, with its title for « À propos de : … ». The page declares
 * it while it is shown; the panel sends its identifiers only, and the API
 * checks them with `can()`.
 */
export interface AssistantSubject {
  context: AgentContext
  label: string
}

/** The subject, read by the assistant's button. */
const SubjectContext = createContext<AssistantSubject | null>(null)
/** Its setter, stable: a page that declares never renders again for it. */
const SetSubjectContext = createContext<
  (subject: AssistantSubject | null) => void
>(() => undefined)

export function AssistantSubjectProvider({
  children,
}: {
  children: ReactNode
}) {
  const [subject, setSubject] = useState<AssistantSubject | null>(null)
  return (
    <SetSubjectContext.Provider value={setSubject}>
      <SubjectContext.Provider value={subject}>
        {children}
      </SubjectContext.Provider>
    </SetSubjectContext.Provider>
  )
}

/** The subject declared by the page shown, null on any other page. */
export const useAssistantSubject = () => useContext(SubjectContext)

/**
 * Declares the element a page shows while it is mounted; outside the
 * provider (a child's session), nothing happens. The effect follows the
 * identifiers and the title, not the object, rebuilt at each render.
 */
export function useDeclareSubject(subject: AssistantSubject | null) {
  const setSubject = useContext(SetSubjectContext)
  const context = subject?.context
  const kind = context?.kind
  const projectId = context?.kind === 'project' ? context.projectId : null
  const lesson = context?.kind === 'lesson' ? context : null
  const courseSlug = lesson?.courseSlug
  const moduleSlug = lesson?.moduleSlug
  const lessonSlug = lesson?.lessonSlug
  const label = subject?.label
  useEffect(() => {
    if (!kind || label === undefined) return
    setSubject({
      context:
        kind === 'project'
          ? { kind, projectId: projectId! }
          : {
              kind,
              courseSlug: courseSlug!,
              moduleSlug: moduleSlug!,
              lessonSlug: lessonSlug!,
            },
      label,
    })
    return () => setSubject(null)
  }, [kind, projectId, courseSlug, moduleSlug, lessonSlug, label, setSubject])
}
