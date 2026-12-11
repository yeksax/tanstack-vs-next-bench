import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/')({ component: Home })

function Home() {
  return (
    <main>
      <h1>Hello from TanStack Start</h1>
      <p>Rendered at {Date.now()}</p>
    </main>
  )
}
