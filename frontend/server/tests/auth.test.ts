import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { app, auth, prisma, registerUser, request, resetDatabase } from './helpers.js'

describe('authentication', () => {
  beforeAll(resetDatabase)
  afterAll(async () => {
    await resetDatabase()
    await prisma.$disconnect()
  })

  it('registers a user and returns a token without the password hash', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Ada Lovelace',
      email: 'ada@test.dev',
      password: 'Password123!',
    })

    expect(response.status).toBe(201)
    expect(response.body.data.token).toBeTruthy()
    expect(response.body.data.user.email).toBe('ada@test.dev')
    expect(response.body.data.user.passwordHash).toBeUndefined()
  })

  it('rejects duplicate emails', async () => {
    const { email } = await registerUser()
    const response = await request(app).post('/api/auth/register').send({
      name: 'Someone Else',
      email,
      password: 'Password123!',
    })
    expect(response.status).toBe(409)
    expect(response.body.error.code).toBe('conflict')
  })

  it('rejects a short password with validation details', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Short Pass',
      email: 'short@test.dev',
      password: 'abc',
    })
    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('bad_request')
    expect(response.body.error.details.length).toBeGreaterThan(0)
  })

  it('logs in with valid credentials and rejects invalid ones', async () => {
    const { email } = await registerUser()

    const bad = await request(app)
      .post('/api/auth/login')
      .send({ email, password: 'WrongPassword1!' })
    expect(bad.status).toBe(401)

    const good = await request(app)
      .post('/api/auth/login')
      .send({ email, password: 'Password123!' })
    expect(good.status).toBe(200)
    expect(good.body.data.token).toBeTruthy()
  })

  it('protects routes and resolves the current user', async () => {
    const anon = await request(app).get('/api/auth/me')
    expect(anon.status).toBe(401)

    const { token, user } = await registerUser()
    const me = await request(app).get('/api/auth/me').set(auth(token))
    expect(me.status).toBe(200)
    expect(me.body.data.id).toBe(user.id)
  })

  it('rejects a tampered token', async () => {
    const response = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer not-a-real-token')
    expect(response.status).toBe(401)
  })
})
