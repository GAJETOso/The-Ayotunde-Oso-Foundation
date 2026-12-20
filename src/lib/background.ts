import { after } from 'next/server'

// Runs slow work (email, webhooks) after the HTTP response has been sent.
export function runInBackground(label: string, task: () => Promise<unknown>) {
  after(async () => {
    try {
      await task()
    } catch (error) {
      console.error(`Background task failed: ${label}`, error)
    }
  })
}
