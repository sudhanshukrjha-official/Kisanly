/**
 * The notification sound.
 *
 * Synthesised rather than shipped: two short sine tones through an envelope is
 * a few lines and no binary, it cannot 404, and it stays audible on a phone
 * speaker in a field, which a subtle sample would not.
 *
 * Everything here fails quietly. A browser that blocks audio until it has seen
 * a gesture, a device with no audio at all, a user who has muted us - none of
 * those should ever reach a render.
 */

const MUTE_KEY = 'farmapp.notify.muted'

let ctx: AudioContext | null = null

export function isMuted(): boolean {
  if (typeof window === 'undefined') return true
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1'
  } catch {
    return false
  }
}

export function setMuted(muted: boolean) {
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0')
  } catch {
    // Storage blocked; the preference lasts for this page only.
  }
}

/** A rising two-tone chime. Roughly 400ms, and deliberately not a tune. */
export function playChime() {
  if (typeof window === 'undefined' || isMuted()) return
  try {
    const Ctor = window.AudioContext ?? (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return
    ctx ??= new Ctor()
    // Browsers suspend the context until the page has seen a gesture. By the
    // time a request arrives the user has been clicking around, so this
    // normally resolves - and when it does not, nothing breaks.
    if (ctx.state === 'suspended') void ctx.resume()

    const start = ctx.currentTime
    const tones = [
      { freq: 880, at: 0 },
      { freq: 1174.66, at: 0.14 },
    ]

    for (const tone of tones) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = tone.freq
      const t = start + tone.at
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.18, t + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.26)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.3)
    }
  } catch {
    // No audio on this device. The popup still appears.
  }
}

/**
 * A system notification, when the user has granted one. Purely additive: the
 * in-app popup is the real channel, and this only helps when the tab is in the
 * background.
 */
export function systemNotify(title: string, body: string) {
  if (typeof window === 'undefined' || !('Notification' in window)) return
  try {
    if (Notification.permission === 'granted') {
      new Notification(title, { body })
    }
  } catch {
    // Some browsers throw on construction outside a service worker. Ignore.
  }
}

export async function askForSystemNotifications(): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false
  try {
    if (Notification.permission === 'granted') return true
    if (Notification.permission === 'denied') return false
    return (await Notification.requestPermission()) === 'granted'
  } catch {
    return false
  }
}
