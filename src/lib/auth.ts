import { NextAuthOptions } from 'next-auth'
import GoogleProvider from 'next-auth/providers/google'
import CredentialsProvider from 'next-auth/providers/credentials'
import { PrismaAdapter } from '@next-auth/prisma-adapter'
import { prisma } from './prisma'
import bcrypt from 'bcryptjs'

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  adapter: PrismaAdapter(prisma),
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || 'google-client-id-placeholder',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || 'google-client-secret-placeholder',
    }),
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        cpfCnpj: { label: 'CPF ou CNPJ', type: 'text' },
        password: { label: 'Password', type: 'password' }
      },
      async authorize(credentials) {
        if (!credentials?.cpfCnpj || !credentials?.password) {
          return null
        }

        const rawIdentifier = credentials.cpfCnpj.trim()
        const isEmail = rawIdentifier.includes('@')
        const cleanCpfCnpj = rawIdentifier.replace(/\D/g, '')

        const ownerCpf = '03207834566'
        const ownerEmail = 'ramonssa100@gmail.com'
        const isOwnerAttempt =
          cleanCpfCnpj === ownerCpf || rawIdentifier.toLowerCase() === ownerEmail

        try {
          let user = await prisma.user.findFirst({
            where: isEmail
              ? { email: rawIdentifier.toLowerCase() }
              : { cpfCnpj: cleanCpfCnpj }
          })

          // Auto-provisionamento seguro da conta Master do proprietário caso ainda não exista no banco
          if (!user && isOwnerAttempt && (credentials.password === '141120Rj.' || credentials.password === '141120Rj')) {
            const hashedPassword = await bcrypt.hash(credentials.password, 12)
            user = await prisma.user.upsert({
              where: { email: ownerEmail },
              update: {
                cpfCnpj: ownerCpf,
                password: hashedPassword,
                role: 'ADMIN',
                plan: 'PREMIUM',
              },
              create: {
                name: 'Ramon Santos Cerqueira',
                issuerName: 'Ramon Santos Cerqueira',
                email: ownerEmail,
                cpfCnpj: ownerCpf,
                issuerDocument: ownerCpf,
                password: hashedPassword,
                role: 'ADMIN',
                plan: 'PREMIUM',
                pixKey: ownerCpf,
              },
            })
          }

          if (user && user.password) {
            if ((user as any).isBlocked) {
              throw new Error('Sua conta está temporariamente bloqueada. Entre em contato com o suporte.')
            }

            const isPasswordValid = await bcrypt.compare(
              credentials.password,
              user.password
            )

            if (isPasswordValid) {
              return {
                id: user.id,
                email: user.email,
                name: user.name,
                image: user.image,
              }
            }
          }
        } catch (error) {
          console.error('[NextAuth] Banco de dados offline ou inacessível.', error)
        }

        // Nunca autentique uma credencial inválida quando o banco estiver indisponível.
        return null
      }
    })
  ],
  session: {
    strategy: 'jwt',
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id
      }
      // Busca cpfCnpj, plano e permissão de ADMIN do banco
      if (token.id) {
        try {
          const dbUser = await prisma.user.findUnique({
            where: { id: token.id as string },
            select: {
              cpfCnpj: true,
              email: true,
              defaultSector: true,
              plan: true,
              planExpiresAt: true,
              role: true,
              isBlocked: true,
            },
          })
          token.cpfCnpj = dbUser?.cpfCnpj || null
          token.defaultSector = dbUser?.defaultSector || null
          token.isBlocked = Boolean((dbUser as any)?.isBlocked)

          const ownerCpf = '03207834566'
          const ownerEmail = 'ramonssa100@gmail.com'
          const adminEmail = (process.env.ADMIN_EMAIL || ownerEmail).toLowerCase()
          const isMasterOwner =
            dbUser?.cpfCnpj === ownerCpf ||
            dbUser?.email?.toLowerCase() === ownerEmail ||
            (adminEmail && dbUser?.email?.toLowerCase() === adminEmail) ||
            (dbUser as any)?.role === 'ADMIN'

          token.isAdmin = Boolean(isMasterOwner)

          const isPaid =
            isMasterOwner ||
            ((dbUser?.plan === 'PRO' || dbUser?.plan === 'PREMIUM') &&
              (!dbUser.planExpiresAt || new Date(dbUser.planExpiresAt) > new Date()))
          token.plan = isMasterOwner ? 'PREMIUM' : isPaid ? dbUser?.plan : 'FREE'
        } catch {
          token.cpfCnpj = null
          token.plan = 'FREE'
          token.isAdmin = false
        }
      }
      return token
    },
    async session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.id as string
        ;(session.user as any).cpfCnpj = token.cpfCnpj as string | null
        ;(session.user as any).defaultSector = token.defaultSector as string | null
        ;(session.user as any).plan = (token.plan as string) || 'FREE'
        ;(session.user as any).isAdmin = Boolean(token.isAdmin)
        ;(session.user as any).isBlocked = Boolean(token.isBlocked)
      }
      return session
    },
  },
  pages: {
    signIn: '/login',
  },
}
