This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## FacultyFinder backend

The backend uses Supabase Route Handlers and server-side authorization. Supabase
table definitions, RLS policies, migration instructions, and auth setup are in
[`supabase/README.md`](./supabase/README.md).

### Environment

Set these in `.env.local` and in the deployment environment:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server only; never expose to browser code)
- `GEMINI_API_KEY` (server only)
- `GEMINI_MODEL` (optional; defaults to `gemini-2.5-flash`)
- `FACULTY_DATA_SOURCE=mock` to use fictional sample records
- `FACULTY_ATTENDANCE_PROVIDER=mock` to simulate campus presence

The default faculty data source is Supabase. If no attendance provider is
configured, presence is reported as unknown; no biometric hardware is assumed.

### API routes

- `GET /api/faculty?q=&department_id=&expertise=&limit=&offset=`
- `GET /api/faculty/search?q=&department_id=&expertise=&limit=&offset=`
- `POST /api/faculty/search` accepts `{ "q": "...", "department_id": "...", "expertise": "...", "limit": 20, "offset": 0 }`
- `GET /api/faculty/:facultyId`
- `GET /api/faculty/:facultyId/availability`
- `GET /api/faculty/:facultyId/presence`
- `PATCH /api/faculty/availability` sets live availability/status with optional expiry
- `PATCH /api/faculty/location` sets or clears a faculty's campus location
- `GET /api/campus/buildings`
- `GET /api/campus/rooms?building_id=...`
- `POST /api/admin/faculty/import` previews or imports CSV faculty rows
- `GET /api/admin/faculty/verification` lists unverified faculty
- `PATCH /api/admin/faculty/:facultyProfileId/verification` approves or unapproves a profile
- `POST /api/faculty/:facultyId/reports` submits a faculty report
- `GET|PATCH /api/admin/faculty/reports` lists and reviews faculty reports
- `GET|POST /api/student/queries`

CSV import accepts `{ "mode": "preview" | "import", "csv": "..." }`.
Required headers are `email,full_name,department_slug,title`; optional headers
are `bio,office_location,website_url,expertise`. Expertise values may be
separated by semicolons or pipes. Import sends account invitations, creates
faculty profiles as unverified, and returns row-level validation/import errors.

Successful API responses use `{ "data": ..., "error": null }`; errors use
`{ "data": null, "error": { "code": "...", "message": "..." } }`.
Search success is `{ "data": { "results": [] }, "error": null }`; search
failures use `{ "data": null, "error": { "code": "SEARCH_FAILED", "message": "Unable to search faculty" } }`.

Run checks with `npm test`, `npm run lint`, `npx tsc --noEmit`, and
`npm run build`. To include local frontend and unauthenticated API smoke checks,
start the app and set `TEST_BASE_URL=http://127.0.0.1:3000` before `npm test`.
The smoke tests do not create or modify database records.
