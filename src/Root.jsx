import { useCallback, useState } from 'react'
import App from './App.jsx'
import Intro from './intro/Intro.jsx'
import { shouldPlayIntro } from './intro/support.js'

// The portfolio plus, on a first visit, the Lit Room intro laid over it.
export default function Root() {
  const [introDone, setIntroDone] = useState(() => !shouldPlayIntro())
  const handleIntroDone = useCallback(() => setIntroDone(true), [])

  return (
    <>
      {/* The portfolio is in the DOM from the start; while the intro covers it, it is inert. */}
      <div inert={!introDone}>
        <App />
      </div>
      {!introDone && <Intro onDone={handleIntroDone} />}
    </>
  )
}
