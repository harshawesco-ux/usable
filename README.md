# Usable · Wesco-branded foundation

A Next.js usability research workspace with Supabase email/password auth. **Development build, not production ready.** Figma is for UI preview only; run the app on a Next.js-compatible host for authentication and data.

## Setup
1. Install Node.js 22+ and run `npm install`.
2. Copy `.env.example` to `.env.local` and fill in your Supabase project URL and **publishable/anon** key. Never use the service-role key in `NEXT_PUBLIC_` variables.
3. In Supabase, open SQL Editor and run `sql/001_initial.sql` against a new development project.
4. Enable Supabase Authentication > Providers > Email.
5. In Supabase Authentication > URL Configuration, add `http://localhost:3000/auth/callback` and your deployed domain's `/auth/callback` as allowed redirect URLs.
6. Run `npm run dev`; open `http://localhost:3000`.
7. Run `npm test`, `npm run typecheck`, and `npm run build` before deployment.

## Architecture
- Supabase Auth: sign-up, email/password sign-in, password reset request, sign-out, session cookies.
- Supabase Postgres: organizations, memberships, projects with RLS.
- Next.js: server-side protected dashboard, client-side forms.
- GitHub OAuth: deliberately deferred; can later be enabled through Supabase Auth.

## Branding
Uses official Wesco Green (#00AA13), Charcoal Black (#1D252D), White (#FFFFFF), Steel Grey (#B7C9D3), and Granite Grey (#4F758B). The landing page references an official Wesco-hosted logo illustration. For offline or production use, replace the remote image with an approved logo asset supplied by Wesco brand marketing. Do not redraw, recolor, or modify the logo. Wesco guidelines note U.S./Canada usage scope; confirm the approved regional variant for other markets.
Source: https://www.wesco.com/us/en/our-company/news-and-insights/our-brand.html

## Known limitations / production gates
- Full Next.js runtime not validated here; dependencies could not be installed in the isolated build environment.
- Password reset email request exists, but the post-redirect password update screen must be implemented before release.
- Organization creation and project listing are implemented; studies, SDK, session capture and analytics remain future work.
- RLS policies are initial protections, not a completed security audit. Add tenant isolation integration tests, rate limiting, audit logging, backup/recovery, data retention and privacy review.
- Do not point Figma Make's preview at privileged database credentials or assume its runtime can execute Next.js server components.
- Never commit `.env.local`; use hosting provider secret configuration for deployment.
