import type { ReactNode } from 'react'
import { ThemeToggle } from './ThemeToggle'

export interface DeviceFrameProps {
  children: ReactNode
  variant?: 'laptop' | 'phone'
}

/**
 * The shell around every screen.
 *
 * It used to be a device: a card with a border, rounded corners, a drop shadow, a
 * max-width and a masthead reading "Oakridge Hub / Story workspace". That framing is
 * gone. The start screen is the start screen and the game is the game, and a border
 * around either one just makes the window look like a screenshot of a window.
 *
 * The only chrome left is the theme toggle, floated out of the way in the corner. It
 * lives here rather than on each screen because it is the one control that belongs to
 * the window rather than to the story.
 */
export function DeviceFrame({ children, variant = 'laptop' }: DeviceFrameProps) {
  return (
    <div className={`site-shell ${variant === 'phone' ? 'site-frame-phone' : ''}`}>
      <div className="site-theme">
        <ThemeToggle />
      </div>
      {children}
    </div>
  )
}
