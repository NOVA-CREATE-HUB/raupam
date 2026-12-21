import { Moon, Sun } from 'lucide-react'
import { useWords } from '../lib/settings'
import { useTheme } from '../lib/theme'

/**
 * After a click with the mouse or a tap, the button lets go of the keyboard focus, so that typing
 * afterwards (a space, say) cannot switch the theme again by accident. Keyboard presses keep the focus.
 */
export function ThemeToggle({ className = '' }: { className?: string }) {
  const { dark, toggle } = useTheme()
  const words = useWords()
  return (
    <button
      onClick={(event) => {
        toggle()
        if (event.detail > 0) event.currentTarget.blur()
      }}
      aria-label={words(dark ? 'header.theme_light' : 'header.theme_dark')}
      className={`grid size-11 place-items-center ${className}`}
    >
      {dark ? <Sun size={19} strokeWidth={1.5} /> : <Moon size={19} strokeWidth={1.5} />}
    </button>
  )
}
