import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { app, auth, prisma, registerUser, request, resetDatabase } from './helpers.js'

describe('account endpoints', () => {
  beforeAll(resetDatabase)
  afterAll(async () => {
    await resetDatabase()
    await prisma.$disconnect()
  })

  it('reports service health without authentication', async () => {
    const response = await request(app).get('/api/health').expect(200)
    expect(response.body.data.status).toBe('ok')
    expect(['local', 'configured']).toContain(response.body.data.aiProvider)
  })

  it('logs out with a token and rejects anonymous logout', async () => {
    const { token } = await registerUser()

    const anon = await request(app).post('/api/auth/logout')
    expect(anon.status).toBe(401)

    const response = await request(app).post('/api/auth/logout').set(auth(token)).expect(204)
    expect(response.text).toBe('')

    // The API is stateless: the token still resolves after logout.
    const me = await request(app).get('/api/auth/me').set(auth(token)).expect(200)
    expect(me.body.data.email).toBeTruthy()
  })

  it('changes the password and invalidates the old one', async () => {
    const { token, email } = await registerUser()

    const anon = await request(app)
      .post('/api/auth/change-password')
      .send({ currentPassword: 'Password123!', newPassword: 'NewPassword456!' })
    expect(anon.status).toBe(401)

    const shortNew = await request(app)
      .post('/api/auth/change-password')
      .set(auth(token))
      .send({ currentPassword: 'Password123!', newPassword: 'short' })
    expect(shortNew.status).toBe(400)
    expect(shortNew.body.error.code).toBe('bad_request')

    const wrongCurrent = await request(app)
      .post('/api/auth/change-password')
      .set(auth(token))
      .send({ currentPassword: 'WrongPassword1!', newPassword: 'NewPassword456!' })
    expect(wrongCurrent.status).toBe(401)
    expect(wrongCurrent.body.error.code).toBe('unauthorized')

    await request(app)
      .post('/api/auth/change-password')
      .set(auth(token))
      .send({ currentPassword: 'Password123!', newPassword: 'NewPassword456!' })
      .expect(204)

    const oldPassword = await request(app)
      .post('/api/auth/login')
      .send({ email, password: 'Password123!' })
    expect(oldPassword.status).toBe(401)

    const newPassword = await request(app)
      .post('/api/auth/login')
      .send({ email, password: 'NewPassword456!' })
    expect(newPassword.status).toBe(200)
    expect(newPassword.body.data.token).toBeTruthy()
  })
})
