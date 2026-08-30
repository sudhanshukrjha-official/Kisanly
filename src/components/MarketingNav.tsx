import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { Button } from '@/components/ui'
import { PreferenceToggles } from '@/components/Preferences'
import { useT } from '@/i18n'
import { cn } from '@/lib/utils'

/**
 * The marketing navigation.
 *
 * Transparent over the hero, then a cream wash and a hairline once the page has
 * moved - so the first viewport reads as one uninterrupted image and the bar
 * only asserts itself when there is content behind it to separate from.
 *
 * The links are in-page anchors; the two buttons are the real routes, and both
 * go where they went before this redesign.
 */

const SECTIONS = [
  { id: 'platform', label: 'Platform' },
  { id: 'how', label: 'How it works' },
  { id: 'numbers', label: 'Numbers' },
  { id: 'product', label: 'Product' },
]

export function MarketingNav() {
  const { t } = useT()
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // A menu that stays open behind a navigation is a trap on a phone.
  useEffect(() => {
    if (!open) return
    const close = () => setOpen(false)
    window.addEventListener('hashchange', close)
    return () => window.removeEventListener('hashchange', close)
  }, [open])

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 transition-all duration-300',
        scrolled || open ? 'border-b border-line bg-canvas/85 backdrop-blur-md' : 'border-b border-transparent',
      )}
    >
      <div className="measure flex h-16 items-center justify-between gap-6 sm:h-20">
        <Link to="/" className="flex items-center gap-2.5" onClick={() => setOpen(false)}>
          <Mark />
          <span className="text-[15px] font-medium tracking-[-0.02em] text-ink">Kisanly</span>
        </Link>

        <nav className="hidden items-center gap-9 md:flex">
          {SECTIONS.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className="text-[13.5px] text-ink-soft transition-colors hover:text-ink"
            >
              {t(s.label)}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <PreferenceToggles className="mr-1" />
          <Link to="/accounts">
            <Button variant="ghost" size="sm">
              {t('Sign in')}
            </Button>
          </Link>
          <Link to="/accounts">
            <Button size="sm">{t('Get started')}</Button>
          </Link>
        </div>

        <button
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? t('Close menu') : t('Open menu')}
          aria-expanded={open}
          className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full text-ink transition-colors hover:bg-ink/[0.05] md:hidden"
        >
          {open ? <X size={19} /> : <Menu size={19} />}
        </button>
      </div>

      {open ? (
        <div className="fade-up border-t border-line bg-canvas md:hidden">
          <div className="measure flex flex-col py-3">
            {SECTIONS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                onClick={() => setOpen(false)}
                className="border-b border-line py-4 text-[17px] tracking-[-0.02em] text-ink"
              >
                {t(s.label)}
              </a>
            ))}
            <div className="flex flex-col gap-2.5 pt-5 pb-2">
              <Link to="/accounts" onClick={() => setOpen(false)}>
                <Button className="w-full" size="lg">
                  {t('Get started')}
                </Button>
              </Link>
              <Link to="/accounts" onClick={() => setOpen(false)}>
                <Button className="w-full" size="lg" variant="secondary">
                  {t('Sign in')}
                </Button>
              </Link>
              <PreferenceToggles className="justify-center pt-1" />
            </div>
          </div>
        </div>
      ) : null}
    </header>
  )
}

/** A furrow, drawn rather than iconographic. */
export function Mark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'flex h-7 w-7 items-center justify-center rounded-full bg-forest',
        className,
      )}
    >
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden="true">
        <path
          d="M4 18c6-1 10-5 16-14M4 18c0-6 4-9 10-10M4 18h16"
          fill="none"
          stroke="currentColor"
          className="text-canvas"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    </span>
  )
}
