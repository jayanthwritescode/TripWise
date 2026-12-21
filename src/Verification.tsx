import { useEffect, useRef, useState } from 'react'
import { siteKey } from './generate'
type Turnstile = { render: (node: HTMLElement, options: object) => string; remove: (id: string) => void }
declare global {
  interface Window {
    turnstile?: Turnstile
  }
}
export default function Verification({ onToken }: { onToken: (token: string) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let id: string | undefined
    const fail = () => {
      onToken('')
      setFailed(true)
    }
    function init() {
      if (!ref.current || !window.turnstile) return
      id = window.turnstile.render(ref.current, {
        sitekey: siteKey,
        action: 'itinerary',
        size: 'flexible',
        callback: onToken,
        'error-callback': fail,
        'expired-callback': () => onToken(''),
      })
    }
    const script = document.createElement('script')
    if (window.turnstile) init()
    else {
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      script.async = true
      script.onload = init
      script.onerror = fail
      document.head.appendChild(script)
    }
    return () => {
      if (id) window.turnstile?.remove(id)
      script.onload = null
      script.onerror = null
      script.remove()
    }
  }, [onToken])
  return (
    <>
      <div ref={ref} />
      {failed && <p role="alert">Verification couldn’t load. Try local planning.</p>}
    </>
  )
}
