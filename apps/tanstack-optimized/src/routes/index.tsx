import { createFileRoute } from '@tanstack/react-router'

// Página estática: pré-renderizada no build.
export const Route = createFileRoute('/')({ component: Home })

function Home() {
  return (
    <main>
      <h1>Hello from TanStack Start</h1>
      <p>Static page, prerendered at build time.</p>
    </main>
  )
}
