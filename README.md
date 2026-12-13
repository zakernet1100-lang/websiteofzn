# Zaker Net website

Static site (index.html, logo.png) on Vercel. Backend: Supabase project "zn website", table connection_request (insert-only for the public).

## Portals
- `portal.html`: client portal (sign up/in, connection request, bills, payments, support)
- `admin.html`: staff portal (superadmin, bill collector, technician)
- Shared: `common.js`, `portal.css`
- Database, role checks (RLS and functions) and the `client-signup` Edge Function live in the Supabase project "zn website"
- To make the first superadmin: sign up in the portal, then insert that user into `public.staff` from the Supabase SQL editor
