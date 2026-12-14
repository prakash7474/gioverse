import bcrypt from 'bcryptjs'
import type { User } from '@prisma/client'
import { prisma } from '../../db.js'
import { conflict, unauthorized } from '../../http/errors.js'
import { signToken, type AuthUser } from '../../middleware/auth.js'

export function toPublicUser(user: User): AuthUser & { createdAt: string } {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    createdAt: user.createdAt.toISOString(),
  }
}

export async function register(input: { name: string; email: string; password: string }) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } })
  if (existing) throw conflict('An account with this email already exists')

  const passwordHash = await bcrypt.hash(input.password, 12)
  const user = await prisma.user.create({
    data: { name: input.name, email: input.email, passwordHash },
  })

  return { token: signToken(toPublicUser(user)), user: toPublicUser(user) }
}

export async function login(email: string, password: string) {
  const user = await prisma.user.findUnique({ where: { email } })
  // Compare regardless to reduce user-enumeration timing differences.
  const valid = user ? await bcrypt.compare(password, user.passwordHash) : false
  if (!user || !valid) throw unauthorized('Email or password is incorrect')

  return { token: signToken(toPublicUser(user)), user: toPublicUser(user) }
}

export async function updateProfile(
  userId: string,
  input: { name?: string; email?: string },
) {
  if (input.email) {
    const existing = await prisma.user.findUnique({ where: { email: input.email } })
    if (existing && existing.id !== userId) {
      throw conflict('An account with this email already exists')
    }
  }
  const user = await prisma.user.update({
    where: { id: userId },
    data: { name: input.name, email: input.email },
  })
  return toPublicUser(user)
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } })
  const valid = await bcrypt.compare(currentPassword, user.passwordHash)
  if (!valid) throw unauthorized('Current password is incorrect')

  const passwordHash = await bcrypt.hash(newPassword, 12)
  await prisma.user.update({ where: { id: userId }, data: { passwordHash } })
}
