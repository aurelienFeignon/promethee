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

const SubjectContext = createContext<{
  subject: AssistantSubject | null
  setSubject: (subject: AssistantSubject | null) => void
}>({ subject: null, setSubject: () => undefined })

export function AssistantSubjectProvider({
  children,
}: {
  children: ReactNode
}) {
  const [subject, setSubject] = useState<AssistantSubject | null>(null)
  return (
    <SubjectContext.Provider value={{ subject, setSubject }}>
      {children}
    </SubjectContext.Provider>
  )
}

/** The subject declared by the page shown, null on any other page. */
export const useAssistantSubject = () => useContext(SubjectContext).subject

/**
 * Declares the element a page shows while it is mounted; outside the
 * provider (a child's session), nothing happens.
 */
export function useDeclareSubject(subject: AssistantSubject | null) {
  const { setSubject } = useContext(SubjectContext)
  const key = subject && JSON.stringify(subject)
  useEffect(() => {
    if (!key) return
    setSubject(JSON.parse(key) as AssistantSubject)
    return () => setSubject(null)
  }, [key, setSubject])
}
