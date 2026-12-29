import type { ReactNode } from 'react'

export interface ScreenChromeProps {
  topBar?: ReactNode
  children: ReactNode
}

export function ScreenChrome({ topBar, children }: ScreenChromeProps) {
  return (
    <div className="flex flex-col">
      {topBar}
      <div className="min-w-0 p-4 sm:p-8">{children}</div>
    </div>
  )
}
