import { withAuth } from 'next-auth/middleware'

export default withAuth({
  callbacks: {
    authorized: ({ token }) => !!token,
  },
})

export const config = {
  matcher: [
    '/((?!api/auth|api/webhooks|api/cron|login|register|forgot-password|reset-password|manifest.json|_next/static|_next/image|favicon.ico).*)',
  ],
}
