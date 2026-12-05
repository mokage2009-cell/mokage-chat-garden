<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- The ported chat app lives in src/app (screens, lib) and renders from src/routes/index.tsx; keep it there rather than splitting into routes, because it is a single-screen state-driven app.
- Sign-in uses a user ID + password mapped to an internal email (src/app/lib/accountRules.ts); accounts are created server-side so no confirmation email is needed.
- Storage buckets are private (public buckets are blocked by workspace policy); uploads store long-lived signed URLs.
- RLS identifies the caller via public.current_login_id(); the owner/admin is the profile with account_number 1.
- Resolve friendship states symmetrically through shared friendship rules; enforce duplicate prevention and mutual removal in database functions so UI direction cannot change permissions.
- Preserve conversation_scope_id when recruitment posts are deleted; use the oldest accepted relationship for both participants and merge legacy duplicate scopes in admin history.
- Feature screens are lazy-loaded within the state-driven home shell to reduce initial downloads without changing navigation.
- Gallery URLs and media are separate rows sharing a batch ID, so filters and cursor pagination operate on individual items; all signed-in users may read and send, with sender identity enforced by RLS.
- Chat fetches recent paged history, and shared media rules validate text and batch limits with bounded upload concurrency to avoid loading entire histories or flooding uploads.
- Layout preferences live in a hydrated provider and CSS width tokens; keep feature screens state-driven and adapt by available viewport width rather than device names.
- Chat synchronization uses private, authorized, data-free room broadcasts with statement-level triggers and bounded-window refetches; never broadcast message bodies or unfiltered deletion events.
- Message deletion must filter by message ID and caller identity and be enforced by RLS; parse HTTP(S) links with linkifyjs and open them with noopener/noreferrer.
- Guest rooms use separate opaque session tokens and locked-down database RPCs, never anonymous Auth signup; room access, capacity, content rules and flood bans are enforced atomically in the database.
- Keep the guest lobby and member app mounted under a shared state-driven workspace so changing views does not leave rooms or reset member navigation.
- Guest message delivery uses one shared three-second cursor poll only while rooms are joined; this supports unauthenticated room isolation without public realtime payloads or per-room polling.
- Guest and member views share theme tokens; member switching is integrated into the home header with a compact fallback on other screens to preserve joined rooms.
- Feature badges use account-scoped database read markers and server aggregation, exclude self activity, and refresh through one bounded five-second poll while visible.
- Free image generation uses the verified Pollinations Classic endpoint; reserve daily quota and the global 45-second interval atomically in the database, and settle requests only on the authenticated server.
- Chat access policies reuse authorized scopes; call updates preserve immutable message fields and validate participant-specific state transitions.
