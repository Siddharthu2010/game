import type { ReactNode } from 'react'
import { ThemeToggle } from './ThemeToggle'

export interface DeviceFrameProps {
  children: ReactNode
  variant?: 'laptop' | 'phone'
}

export function DeviceFrame({ children, variant = 'laptop' }: DeviceFrameProps) {
  return (
    <div className="site-shell">
      <div className={`site-frame ${variant === 'phone' ? 'site-frame-phone' : ''}`}>
        <header className="site-masthead">
          <div className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none">
              <path d="M5 19h5l3-9 5 15 4-12 2 6h3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div>
            <div className="brand-name">Oakridge Hub</div>
            <div className="brand-caption">Story workspace</div>
          </div>
          <span className="masthead-rule" aria-hidden="true" />
          <span className="masthead-edition">Zero Day</span>
          <ThemeToggle />
        </header>
        {children}
      </div>
    </div>
  )
}
