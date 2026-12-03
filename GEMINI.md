# Project Context & Purpose
Next.js web application used for running an annual MLB minor league player draft.

## Tech Stack & Architecture
- **Language/Runtime:** Node.js v24, TypeScript
- **Framework:** Next.js 16 (App Router, Turbopack)
- **Database / ORM:** Neon PostgreSQL, Drizzle ORM (`drizzle-orm` v1 beta)
- **Auth:** Clerk (`@clerk/nextjs`)
- **Realtime & Background Jobs:** Pusher (`pusher` / `pusher-js`), Inngest (`inngest`)
- **Email:** Resend + React Email
- **Styling & UI:** Tailwind CSS v4, shadcn/ui (`new-york` style), Radix UI, Lucide icons

## Folder Organization
- `/src/app/` - App Router pages, layouts, and API route handlers (`/src/app/api/`)
- `/src/app/_features/` - Domain-centric modules (`drafts`, `leagues`, `players`, `team`, `posts`, `emails`) containing UI components, server actions, use cases, and queries
- `/src/_components/` - Shared UI components and shadcn/ui primitives (`/src/_components/ui/`)
- `/src/inngest/` - Inngest client and functions for draft timing triggers
- `/src/server/db/` - Drizzle database connection and schema files
- `/src/server/pusher/` - Server-side Pusher configuration and event helpers
- `/src/lib/` - Shared utilities (`auth.ts`, `date-utils.ts`, `utils.ts`)
- `/src/hooks/` - Client-side React hooks (`table.ts`, `use-mobile.tsx`)
- `/src/emails/` - React Email / Resend templates
- `/src/styles/` - Global CSS and Tailwind v4 theme configuration
- `/src/types/` - Shared TypeScript ambient and domain types
- `/src/proxy.ts` - Next.js 16 request proxy / Clerk auth middleware

## Coding Standards & Rules
- **Server Components:** Use React Server Components by default; only add `"use client"` when strictly necessary for browser interactivity or client hooks.
- **Validation:** Explicitly validate all API route and server action inputs using Zod schemas before processing.
- **Error Handling:** Follow the RFC 7807 Problem Details format for failed HTTP API responses.
- **Imports:** Always use the `~/*` path alias mapped to `./src/*` (e.g., `~/_components/...`, `~/lib/...`, `~/server/db/...`) instead of deep relative paths (`../../`) or `@/*`.
- **Database Safety:** Prefer `npm run db:push:dev` (`drizzle-dev.config.ts`) during local development; never push schema changes to the primary database config without explicit user confirmation.

## Operational Execution Protocol
- **Planning:** For non-trivial, architectural, or multi-feature changes, outline a concise plan and confirm direction before making broad edits (or when `/plan` is invoked). Direct, localized fixes may proceed immediately.
- **Cohesive Changes:** Keep related edits (e.g., schema, server actions, and consuming components) cohesive so TypeScript types remain consistent across files.
- **Verification:** After modifying code, run `npm run check` (`eslint . && tsc --noEmit`)—or `npm run typecheck` / `npm run lint` as appropriate—to ensure zero regressions before finishing.
