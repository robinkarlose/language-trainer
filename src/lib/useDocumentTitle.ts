import { useEffect } from 'react'
import { APP_NAME } from './app.ts'

/** Sets the browser tab title for the current page, e.g. "Levels · Vocabulaire". */
export function useDocumentTitle(pageTitle?: string) {
  useEffect(() => {
    document.title = pageTitle ? `${pageTitle} · ${APP_NAME}` : APP_NAME
  }, [pageTitle])
}
