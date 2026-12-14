import { createApp } from './app.js'
import { config } from './config.js'
import { prisma } from './db.js'

async function main() {
  const app = createApp()

  await prisma.$connect()
  console.log('✓ Database connection established')

  app.listen(config.port, () => {
    console.log(`✓ API listening on http://localhost:${config.port}`)
    console.log(
      config.ai.apiKey
        ? `✓ AI provider configured (${config.ai.model})`
        : '✓ AI provider not configured — using the built-in requirements analyst',
    )
  })
}

main().catch((error) => {
  console.error('Failed to start the API', error)
  process.exit(1)
})
