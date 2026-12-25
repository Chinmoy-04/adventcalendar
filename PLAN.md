# Private Christmas Advent Calendar — Build Plan

## 1. Product and agreed decisions

Build a reusable, password-protected Christmas advent calendar that a creator personalizes for their partner through a configuration file.

The recipient gets a sweet message every day, with short mini games on selected days. The calendar works equally well on phones and computers, with progress synchronized between devices.

**Confirmed requirements**

- One independently deployed website per couple.
- Easy file-based customization: a small settings file and numbered Markdown messages; no visual editor.
- Finalize the UI and build/test the complete system with clearly labelled neutral fixtures first. Real content is then added day by day: the creator publishes each day's content shortly before that day unlocks, rather than all 24 days in one final batch (user decision, 2026-11-27).
- Strong password protection without an authenticator app.
- Future days locked by the server.
- Unlocked days remain available, including missed days.
- A romantic Christmas scene: a snowy, softly blurred village behind a detailed physical-looking calendar, a Christmas tree with heart ornaments and a heart-shaped topper, and an artistic, abstract foreground dove perched on the calendar.
- Claude and Codex can work on the same project folder.

**Defaults**

- 24 days, December 1–24.
- Initial year: 2026; configurable for future years.
- Unlock time: midnight in the configured timezone; default `Europe/Budapest`.
- Editable English interface text, with neutral development fixtures only until the final content phase.
- Six game types are planned. Dates 4, 8, 12, 16, 20, and 23 are suggestions; the creator assigns activities day by day after launch.
- Christmas Eve supports a longer personal letter; its content is supplied in the final phase.

**Canonical project folder:** `D:\Advent calendar`.

**Plan file:** `D:\Advent calendar\PLAN.md`.

**Status:** Finalized for phased implementation. All UI interview choices are confirmed, including 7A (quietly alive dove), 8A (closed drawers with gold heart seals), and 9A (piano music and effects; music on from sign-in since 2026-11-30). The final cabinet colour is intentionally selected later from working previews. Personal messages, photos, game clues, and activity assignments are published day by day just before each reveal, starting in Phase 8. Phases 1–5 are complete; see the phase table in section 5.

**Timeline decision (2026-11-27):** the full plan is built as specified; launch follows Phase 7 even if that falls after December 1. Days that unlocked before launch remain available as catch-up days. The dove is artistic and abstract rather than realistic.

**Start here:** Claude should read the full specification, then follow the phase roadmap in section 5. The initial implementation task is Phase 1 only; use the starter prompt at the end of section 5.

## 2. Visual design, daily experience, and content

### Art direction

Combine the village background with the keepsake calendar foreground. The user has chosen a tactile, luxurious material treatment close to the supplied references: embossed surfaces, metallic gold detailing, realistic depth, and soft shadows. The cabinet's final colour is deliberately undecided; build four comparison variants before selecting one.

The supplied image, saved at `references/advent-calendar-reference.png`, establishes the calendar's structure and material treatment:

- A central cabinet containing **four columns and six rows of numbered drawers**.
- Two decorative side panels, opened outward.
- Embossed cabinet surfaces, gold detailing, and warm shadows; compare forest green, ivory/champagne, burgundy, and midnight blue before choosing the final cabinet colour.
- Personalized lettering on the side panels.
- Original Christmas artwork using the reference's arrangement and craftsmanship.

Behind it sits a snowy village at blue hour: warmly lit windows, evergreen trees, distant street lamps, and soft golden bokeh. The theme is explicitly romance at Christmas. A recognizable Christmas tree carries heart-shaped ornaments and a heart-shaped topper instead of a star. Layer the tree nearer than the distant village so the heart silhouettes remain legible through the soft focus. The foreground stays sharp and clearly interactive.

A dove sits on the top of the advent calendar in the foreground. It is artistic and abstract rather than realistic — for example a stylized, simplified silhouette with gold-line or paper-cut detailing — while matching the cabinet's craftsmanship and palette. Anchor its perch to the fixed top frame rather than a moving outer panel. Preserve enough space above the cabinet so the bird is visible on phone and desktop without covering numbers, controls, or the status area. The user chose a quietly alive dove (7A): subtle breathing, occasional blinking and small head tilts, expressed in a way that suits the stylized form. It stays perched, briefly looks toward an opened drawer, and settles back. Keep the movement gentle and restrained; it does not fly in, hop around, speak, or act as a clickable control. Pause idle animation when the tab is hidden and use a still pose for reduced motion.

Use the original forest-green palette (`#153E2E`, `#285740`, antique gold `#D4B16A`, ivory `#F6EBD1`, winter navy `#142235`) as one of the four shipped colourways. Keep cabinet surface, raised surface, trim, numerals, content surface, text, and glow in shared theme tokens so the selected colour never becomes hard-coded throughout components. Use self-hosted Bodoni Moda for decorative headings and numbers, and Source Sans 3 for readable messages and controls.

### Calendar colours — all four ship to production

**User decision (2026-11-30):** all four colourways stay available in production. The recipient can switch between them in Sound & settings; there is no single final colour to lock. This replaces the earlier plan to pick one colour in Phase 7 and hide the selector in production.

Build four complete cabinet variants:

| Theme ID | Colour direction | Supplied reference |
|---|---|---|
| `forest-gold` | Original deep forest green with antique gold | `references/advent-calendar-reference.png` |
| `ivory-gold` | Warm ivory/champagne with delicate gold engraving | `references/calendar-ivory-gold.png` |
| `burgundy-gold` | Rich burgundy/wine red with warm gold | `references/calendar-burgundy-gold.png` |
| `midnight-gold` | Deep midnight blue/navy with gold | `references/calendar-midnight-blue-gold.png` |

- Show a cabinet-colour selector in Sound & settings in every environment, production included, so all four can be used on the actual interactive calendar.
- Compare identical geometry, drawer ordering, typography, content fixtures, lighting, and progress states. Preserve each reference's rich material character while avoiding layout changes that would obscure the colour comparison.
- Apply the chosen tokens consistently to the closed cabinet, outer panels, drawer grid, expanded drawer, numbers, trim, focus/hover/locked/opened states, and related controls. Check contrast separately for each variant, especially gold numerals on ivory.
- Keep the snowy romantic village, heart ornaments, heart topper, perched dove, gentle ambient motion, and login/drawer transitions in every variant. These new references do not replace the already-confirmed romantic background or interaction design.
- Treat reference images as art/material guidance, not data: generate each number 1–24 exactly once regardless of duplicated or inconsistent numerals in an image. Do not reproduce screenshot controls or reference-image UI overlays.
- Colour changes are visual only: they must not reset or modify progress, authentication, game state, or unlock dates. The selector grants no access to protected or future content.
- Check closed, open, locked, available, opened, and expanded-drawer states on phone and desktop in every colourway.
- `appearance.theme` in the creator settings is the default colour. A colour the recipient picks is remembered on that device (a cookie holding only the theme ID) and also styles the sign-in page.

Create the scene with layered artwork, SVG, and CSS perspective. A full 3D engine is unnecessary for this design.

### Layout and animation

- **Desktop:** the entire cabinet and both side panels are visible, with the village filling the viewport.
- **Phone (confirmed):** retain the four-by-six drawer arrangement; narrow the decorative side panels and allow normal vertical scrolling. Never shrink the cabinet into tiny targets. Keep the foreground dove visible above the cabinet.
- Keep drawer targets at least 48 pixels in each dimension.
- Arrange numbers in a fixed shuffled order that does not change between visits or devices.
- Highlight today's drawer with a restrained gold glow and a clear "Open today" shortcut.
- **Visible status area (confirmed):** after login, show the personalized title, today's date in the calendar timezone, opened progress such as "8 of 24 opened", and a countdown to the next unlock. Include clear Open today and sound/settings controls. Present these as an elegant, readable part of the scene, not a hidden settings view.
- On phones, allow the status area to wrap into compact rows above the cabinet without shrinking labels or obscuring the dove. Count distinct opened days, not game completions. Derive the countdown from server-provided time and the next unlock timestamp; after the last unlock, replace it with a completed-season message.
- Opening a day pulls its drawer outward and smoothly zooms into it. The selected drawer expands into the foreground content stage for that day's message or game; do not use the previously proposed floating envelope reveal.
- Keep the expanded drawer's selected-theme cabinet colour and gold trim visible around a readable ivory content surface. Finish the zoom before revealing readable text or enabling game input. Use a near-fullscreen stage on phones and a large centered stage on desktop.
- Provide a clear Back to calendar control and Escape support. Reverse the zoom on return, preserve the cabinet's scroll position, and restore keyboard focus to the selected drawer. Treat the expanded stage as a focus-managed modal, with the background inert.
- **Opened drawers (8A, confirmed):** after returning from a day's contents, close its drawer and show a small gold heart seal with a warm glow. Keep the number readable and the drawer clickable for revisiting. The seal reflects the persisted opened-day state, independent of game completion. It appears on other devices after synchronization. More village windows light up as days are opened.
- **Finale (user request, 2026-12-24):** once the server reports all 24 drawers opened, closing the last one starts a 26-second show (`src/app/finale/`, three.js, loaded only when needed). The drawers fly out, the cabinet breaks apart and rebuilds itself as a Christmas tree in its own colour with the drawers as 24 heart ornaments, and "Merry Christmas, my love" is written in sparks (`text.finaleMessage`). Up to 14 photos from the opened days (9 on phones) fly out with the drawers and circle the tree; tapping one brings it forward. They load through the same per-day server checks. It starts by itself once per device; "One last surprise" replays it. This is the one time the dove leaves its perch: it carries the last heart to the tip. Skippable; reduced motion shows the finished tree as a still; without WebGL a drawn tree stands in.
- **Gentle atmosphere (confirmed):** slow snowfall, subtle warm-window flicker, occasional light sparkles, and restrained depth movement. Keep ambient motion quiet around the readable status area, heart-decorated tree, and foreground dove. Pause decorative animation when the tab is hidden.
- Respect reduced-motion preferences and provide an effects toggle.
- **Audio (9A, confirmed):** optional gentle instrumental piano music, soft drawer movement sounds, and a delicate chime when a day is revealed. **Music is on by default and starts when the recipient signs in** (user decision, 2026-11-30; replaces "audio starts off"): the sign-in click unlocks audio, music stays silent on the sign-in page and fades in once sign-in succeeds. Effects are also on by default (user decision, 2026-12-01; replaces "effects start off"). Turning music or effects off is remembered on the device. Provide separate music/effects controls and an overall mute. Save preferences locally, but require a user action before playback in a fresh page session. Pause audio when the tab is hidden and handle blocked playback gracefully.
- Use original or appropriately licensed bundled audio with documented provenance. Music loops smoothly at a low volume; effects remain quiet and do not stack when controls are used repeatedly. Sound must never convey essential information on its own.

### Confirmed login opening sequence

- **Theatre curtain (user decision, 2026-11-28; replaces the earlier password-beneath-the-cabinet screen):** the sign-in page is a full-screen red velvet theatre curtain with gold fringe, a valance, and an embroidered gold heart on the seam, with an ivory-and-gold sign-in card on it. One curtain colour for all four cabinet themes. Before login, show generic artwork only, without personal names, messages, or progress; the calendar is not loaded behind the curtain. The sign-in page and tab title must not reveal that it is an advent calendar (user decision, 2026-11-30): the card says "For you" and the button "Open your surprise".
- A wrong password gives the curtain a small shiver and a gentle error. With the right password the card fades, and the curtain parts to the sides (the heart splits in two) to reveal the cabinet with its panels still closed. An optional soft velvet swish plays only when sound effects are enabled.
- On every successful login, after the curtain has parted, open both panels to reveal the 24 drawers. The first-ever login uses a longer cinematic opening; every later login uses a smooth, quick version. Do not remove the animation from returning logins.
- Initial timing targets: the curtain parts in about 1.4 seconds on the first-ever login and 0.6 seconds on later logins, followed by the panel opening of approximately 2.4 seconds (first) or 0.8 seconds (later); about 3.6 and 1.3 seconds in all. These are tuning defaults for implementation, not changes to the required first-versus-returning behavior.
- Track the completed first opening for the recipient/calendar in the database so a second device uses the shorter version. The animation runs once for each newly authenticated login session; refreshing a page or returning from a drawer within that same session does not replay it.
- Under reduced motion, replace the curtain, the opening, and the drawer zoom with brief transitions while retaining the same states and access rules. There is no Skip intro control (removed at the user's request after manual testing); the opening is short enough not to block access.

### Recipient journey

1. Arrive at the closed theatre curtain with its sign-in card and no personal content exposed.
2. Enter the password; the curtain parts, then the first-login or returning-login cabinet opening plays.
3. See locked, available, and already-opened drawers.
4. Open an available drawer and zoom into its content stage.
5. On a game day, play, request a hint, or skip directly to the message.
6. Read the message and optional photo or accompanying note.
7. Return to the cabinet; progress is saved to the shared database.

The interaction should take about 2–5 minutes. Games have no countdown or permanent failure. Replaying a game must not remove previous completion. User override (2026-12-07): the escape room, tarot, whack-a-mole, password vault and the eight newest games (guess my word, word search, decode my thoughts, make a wish, connect our stars, maze, flip book, find it) show Skip only after 3 minutes of play (changed from 5 on 2026-12-08). Only whack-a-mole and the password vault have hearts; running out offers Try again, never a lost day. The others answer mistakes with a funny line only.

Before December 1, show a countdown. After December 24, the whole calendar remains available as a keepsake.

### Content authoring — day by day after the system is ready

Reserve 24 day slots, but do not write or request the real daily messages, personal photos, game clues, answers, or final activity schedule during UI design and implementation (Phases 1–7). The earlier proposed 24-day writing schedule is not a requirement.

After launch, the creator writes and publishes each day's content shortly before that day unlocks. Publishing one day must never require the remaining future days to be finished. A day that has not been published as ready stays completely locked, even after its unlock time: its drawer cannot be opened and no day content, draft, or fixture text is sent to the browser. Selecting it shows only a short, warm note asking the recipient to wait a little longer for their gift. It is not offered as "Open today", not counted as opened, and becomes available as soon as it is published. Publishing early never opens a day before its unlock time: a day is available only when both conditions hold — its date has arrived and it is published.

Build the UI and reusable game engines with clearly labelled neutral development fixtures. Include short and long text examples, optional-media states, and synthetic game data so the complete experience can be tested without real relationship content.

After the interface, access controls, synchronization, games, and customization workflow pass their checks, the creator fills the day slots progressively. The earlier suggested game dates remain optional; any day can be message-only or select a supported game without editing application components.

**Game specifications**

- **Memory matching:** four pairs; configurable photos or included Christmas illustrations; no move limit.
- **Trivia:** three configurable multiple-choice questions with gentle feedback and hints.
- **Word puzzle:** arrange words into a short phrase; support tapping as well as dragging.
- **Hidden objects:** find six objects in an included illustration; hints highlight the remaining area.
- **Picture puzzle:** a three-by-three image split into tiles; select two tiles to swap them. Include a preview and an illustration fallback when no personal photo is supplied.
- **Decorate a tree:** place five heart-shaped ornaments using dragging or tap-to-select/tap-to-place controls. The tree has a heart-shaped topper matching the scene's romantic Christmas theme. Any arrangement completes the activity.

Every day requires a real message before it is published as ready; development previews may contain unfinished, clearly labelled draft slots, and production days not yet published stay unrevealed. Photos, audio, invitations, and vouchers are optional. An unused optional feature should disappear cleanly.

## 3. Architecture, password protection, and synchronization

### Chosen stack

| Area | Choice |
|---|---|
| Application | Next.js App Router, React, TypeScript |
| Styling | CSS Modules and shared design tokens |
| Animation | Motion for React and CSS |
| Authentication | Supabase Auth |
| Database | Supabase PostgreSQL |
| Personal media | Supabase private Storage |
| Configuration validation | Zod |
| Hosting | Vercel with a server runtime |
| Automated checks | Vitest and Playwright |

Use supported stable releases at implementation time and commit the dependency lockfile. This application requires server execution; do not deploy it as a static export.

### Password protection

Use one pre-provisioned recipient account per deployment. The same account is used on both devices. Public registration is disabled.

- Display a password-only login form; keep the configured account identifier on the server.
- Generate a unique 24-character password during setup. Never use a nickname, birthday, or shared memory as the password.
- Let Supabase Auth store and verify password hashes. Do not put the password or its hash in the personalization file. [Supabase password security](https://supabase.com/docs/guides/auth/password-security)
- Route browser requests through Next.js. Keep authentication tokens in `Secure`, `HttpOnly`, `SameSite=Lax` cookies, with server-side session refresh and no browser Supabase client.
- Permit simultaneous sessions on multiple devices.
- Enforce a seven-day absolute application-session lifetime through a server-side session record; token refresh must not extend that deadline.
- Apply durable login throttling: five failed attempts per 15 minutes per client IP, backed by database state, alongside provider limits. Return generic login errors.
- Validate the request origin for mutations, disable caching of private responses, and enforce authentication on every protected endpoint.
- Provide logout for the current device and a "sign out everywhere" action.
- Password recovery is handled by the creator through a documented administrative procedure that also revokes application sessions.
- Keep service credentials exclusively in server environment variables. Exclude personal content, credentials, and tokens from logs.

Protect data at its access boundary, not only through redirects or hidden interface elements. Next.js explicitly treats Route Handlers and Server Actions as endpoints requiring authorization. [Next.js authentication guidance](https://nextjs.org/docs/app/guides/authentication)

### Daily access rules

Each day has a stored UTC unlock timestamp derived from its calendar date and configured timezone.

- Compare against trusted database time.
- Allow a day only when its unlock timestamp has passed, its content has been published as ready, and the recipient has an active authorized session.
- Apply the same rule to messages, game content, personal media, and progress writes.
- Future-day responses expose only the number, unlock date, and locked state.
- Never embed future messages, game answers, photo URLs, or the complete private configuration in HTML, browser bundles, prefetch responses, or public files.
- Refresh availability at midnight and when a tab regains focus.
- Changing the device clock must not unlock anything.
- Catch-up access remains available for all past days.

Private photos and audio belong in private Storage buckets. Issue short-lived, 120-second signed URLs only after verifying session and day access. Do not use public media URLs or shared public image caches for personal assets. [Supabase private storage](https://supabase.com/docs/guides/storage/buckets/fundamentals)

### Progress and data flow

The database is the source of truth for:

- First opening of each day.
- Whether its message has been revealed.
- Game completion or skipping.
- Saved final tree decoration.
- Whether the recipient has completed or skipped the first cabinet-opening sequence, shared across devices.

Persist meaningful actions immediately. Refetch on page load, window focus, network reconnection, and every 8 seconds while the calendar is visible, so changes from another device appear within 10 seconds (shortened from 10 seconds by user decision, 2026-11-27). This provides synchronization without a separate realtime service.

Use atomic, idempotent updates. Completion must never be overwritten by a later skip or stale device state. Unfinished game attempts restart; completed outcomes and revealed messages persist.

If saving fails, show "Not saved yet" with retry. Do not claim synchronization succeeded. Future content remains unavailable during connection failures.

### Minimum interfaces

Keep the implementation centered on these contracts:

- **Calendar configuration:** year, timezone, names, interface language, editable text, visual settings including `appearance.theme`, and 24 day definitions.
- **Day definition:** stable ID, day number, draft/ready status, Markdown message, optional personal media, and optional typed game configuration. Render Markdown without raw HTML or executable content.
- **Progress record:** recipient ID, calendar ID, day ID, opened/revealed timestamps, activity status, and optional completed activity output.
- **Application session:** provider session ID, recipient ID, expiry, and revocation status.

Provide authenticated endpoints for calendar status, a single day's content, progress updates, and private media access, plus login/logout endpoints. Enforce recipient ownership, session validity, and unlock rules on all relevant paths.

Database policies must deny anonymous access and prevent direct authenticated database access from bypassing day locks. Administrative credentials are reserved for setup/import operations. [Supabase access policies](https://supabase.com/docs/guides/database/postgres/row-level-security)

## 4. Customization and shared Claude/Codex workspace

### Creator workflow

1. Copy the reusable project into a separate private repository (see "Public template and private deployment repository" below).
2. Create its Supabase project and a Vercel deployment connected to the private repository.
3. Copy the supplied settings and day-file templates into the gitignored private content folder.
4. In the final personalization phase, edit the small settings file, then write each numbered Markdown message shortly before its day unlocks; add optional media and game settings without changing application code.
5. Run content validation.
6. Publish the configuration and media to the database and private Storage.
7. Provision the recipient's password.
8. Preview the experience and share the deployed website.

### Public template and private deployment repository

- The public repository `Chinmoy-04/adventcalendar` is the reusable template: application code, synthetic fixtures, and blank templates only. It never contains personal content, media, credentials, or the third-party reference images.
- Personal content lives in a separate **private** GitHub repository created from the template. GitHub forks of a public repository cannot be made private, so do not use the Fork button: create an empty private repository, push the template's `main` to it, and keep the public repository as an `upstream` remote to pull later template fixes (`git pull upstream main`).
- In the private repository only, the creator may commit `content/private/` (including media) as a backup by force-adding it (`git add -f content/private`); the shared `.gitignore` stays unchanged so upstream merges remain clean. Never push the private repository's branches to the public `upstream`.
- Vercel deploys from the private repository (its GitHub integration must be granted access to that repository). Production environment variables are set in Vercel's project settings, never committed.
- Personal content reaches the recipient only through `content:publish` into Supabase and private Storage. The build never reads `content/private/`, so a deployment does not embed personal content even though it is stored in the same private repository.

Provide documented `content:validate` and `content:publish` commands. Publication should update existing days by stable identifiers without resetting progress or deleting unrelated media.

### Easy content customization

- Keep names, year, timezone, interface text overrides, and visual preferences in a small documented YAML settings file: `content/private/calendar.yaml`.
- Keep each day's message in an ordinary Markdown file, numbered `01.md` through `24.md`, under `content/private/days/`. The main message is normal text and paragraphs, not a quoted JSON string.
- Use documented optional frontmatter for a title, media references, and game configuration. Omitted game settings mean a message-only day; omitted media means no empty photo/audio frame.
- Provide a blank template for each supported activity with clearly explained fields, plus separate synthetic development fixtures. Content files never import React components or contain executable code.
- Supply a short customization guide with copy-and-edit examples, a list of editable fields, and a preview that shows the result exactly as the recipient will see it.
- Validation reports the day, filename, and field that needs attention. Draft validation allows incomplete content for development. Production publication works per day: a day published as ready is rejected if it has a missing message, incomplete selected game, or missing media; the whole configuration is rejected for duplicate day numbers or invalid timezones. Future draft days may remain unpublished. Validation warns when a day unlocking within the next 48 hours is still a draft.
- Private content and original personal assets are gitignored. Publicly committed templates contain no real relationship data.
- Publishing content updates stable day records without resetting progress and does not require editing or rebuilding UI components.

Personal configuration is an authoring input, not a frontend import. Only validated, authorized content reaches the recipient's browser.

Provide a local preview mode using a separate development database. It can simulate dates and open every day, but there must be no production query parameter or recipient-accessible switch that bypasses locks.

### D: drive handoff

- Use `D:\Advent calendar` as the canonical project folder.
- Keep this specification at `D:\Advent calendar\PLAN.md`.
- Keep the updated product context and supplied visual reference alongside the plan.
- Open this same folder in Claude Code and Codex for subsequent implementation.
- Preserve the original C: workspace as the planning source; do not develop diverging copies.

### Shared-agent note

Use `D:\Advent calendar\AGENTS.md` as the shared instruction source. The file `D:\Advent calendar\CLAUDE.md` contains an actual `@AGENTS.md` import.

Codex reads `AGENTS.md`; Claude supports importing that same file through `CLAUDE.md`. This avoids maintaining two conflicting instruction documents. [Codex instructions](https://learn.chatgpt.com/docs/agent-configuration/agents-md), [Claude shared instructions](https://code.claude.com/docs/en/memory#share-one-file-with-other-coding-tools)

> This project is shared between Claude Code and Codex. Open the same `D:\Advent calendar` working folder and use this plan as the specification. Read the shared instructions and current handoff notes before editing. Only one agent should modify the working tree at a time. Before making changes, inspect Git status and preserve existing work. Do not switch branches, reset files, or overwrite another agent's changes without coordination. After each phase, update the phase-status table and report results in chat. Update HANDOFF.md only when the user explicitly asks before switching from Claude to Codex or from Codex to Claude; then summarize all work since the previous handoff, checks, outstanding issues, and the next task. Never record credentials or private messages in handoff notes.

Use one repository, one package manager, one dependency lockfile, and shared build/test commands. Agent chat histories are separate; repository documentation carries the handoff.

## 5. Phase-by-phase implementation roadmap

### How Claude should execute this plan

- Work in `D:\Advent calendar`. Read `AGENTS.md`, this plan, `PRODUCT.md`, and `HANDOFF.md` before starting. Inspect existing files and Git status, and preserve changes from the user or another agent.
- Sections 1–4 define the product; these phases define delivery order. Do not simplify away security, animation, four theme variants, or content customization to finish a phase.
- For a request to implement a particular phase, complete that phase and its exit checks, update the phase-status table in this plan, and report results in chat without starting the next phase. A broader build request may authorize multiple phases.
- Update HANDOFF.md only at the user's explicit request before switching agents, in either direction. Routine phase/session completion does not trigger a handoff-file update. Treat its existing contents as a dated snapshot and verify against current repository state before resuming.
- For every phase, update the status table and report in chat: implementation delivered, verification commands/results, files or artifacts to review, unresolved blockers, and the next phase. A written implementation is not proof that its exit checks passed.
- If credentials or an external service are unavailable, finish independent local work and document what remains unverified. Do not weaken authentication or day locks, substitute a production bypass, or mark the blocked phase complete.
- Use neutral fixtures through Phase 7. Do not ask for or write real daily messages, personal photos, game clues, or answers before Phase 8.
- All four colours ship to production (user decision, 2026-11-30); the creator only picks the default `appearance.theme`.
- Maintain one package manager (npm), one dependency lockfile, and clear developer commands. Add no paid services, public publishing, or external messages merely to bypass a missing prerequisite.

### Phase overview

| Phase | Deliverable | Status |
|---|---|---|
| 1 | Project foundation and content contracts | Complete (2026-11-27): clean `npm ci`, typecheck, lint, 17 unit tests, fixture validation, production build, and 6 Playwright smoke tests pass; dev server and fixture viewer checked in a browser |
| 2 | Authentication, private data, and daily access | Complete (2026-11-27) against the development Supabase project: migration applied; 27 integration tests, 30 unit tests, and 14 Playwright tests pass; no secrets in bundles, tracked files, or history. Production project/Vercel setup remains for Phase 7 |
| 3 | One complete daily flow and synchronized progress | Complete (2026-11-27) against the development Supabase project: progress migration applied; 38 integration tests, 42 unit tests, and 27 Playwright tests pass (12 new daily-flow tests: two-session sync, concurrent/stale writes, failed-save retry, lost connection, server-timed midnight unlock with a tampered device clock, session expiry, 360/390 px grid); `npm run check` passes |
| 4 | Finished Christmas scene, animations, and four themes | Complete (2026-11-27): CSS 3D cabinet with hinged engraved panels, blurred village, folded-paper heart tree with heart topper, abstract perched dove, drawer zoom, heart seals, four themes with preview selector, synthesized optional audio (provenance in `ASSETS.md`); `npm run check` passes (42 unit tests); 34 Playwright tests pass, including 7 new scene tests (opening first/returning, zoom and focus, theme independence, muted start and refused playback, hidden-tab pause, reduced motion, 52-capture visual set at 360/390/tablet/1440). Re-verified after design and motion review fixes. Final colour not chosen |
| 5 | Six reusable mini games | Complete (2026-11-27): memory, trivia, word arrangement, hidden objects, 3×3 swap picture puzzle, and heart-tree decorating in the expanded-drawer stage with shared instructions, Hint, Skip to message, Play again, and Back; tap, drag, and keyboard input; nine original fallback illustrations (`ASSETS.md`); tree arrangement saved and returned with the day (migration `20261128090000_activity_output.sql` applied to the development project). `npm run check` passes (56 unit tests); 38 integration tests pass; full Playwright suite 51 passed / 8 skipped (desktop-only tests on the phone project), including 17 new game tests (complete/skip/replay for every game, hints, drag and keyboard, photo media, 360/390 px touch fit, four themes, reduced motion) |
| 6 | Simple content customization and creator tooling | Complete (2026-11-28): lenient draft / strict ready validation with 48-hour and placeholder checks, safe Markdown subset, activity templates for every day type, second-couple synthetic example, `content:publish` (draft placeholders, unpublish/id guards, never deletes media, refuses synthetic content in production) and `content:preview` (separate `-preview` calendar on the development database, simulated dates), creator guide (`docs/CREATOR-GUIDE.md`), `{recipient}`/`{creator}` names in the title, panel lettering, and interface text, and a synthetic audio clip in the example (played in the browser test). Migration `20261128120000_creator_tooling.sql` applied to the development project. `npm run check` passes (97 unit tests); 48 integration tests pass (10 new: publish keeps progress, drafts stay locked and uncounted, invalid content publishes nothing, media never deleted, unpublish/id guards, preview date simulation, recipients cannot call creator functions); full Playwright suite 56 passed / 8 skipped, including 5 new customization tests (second couple's settings, simulated-date locks, Markdown, photo/game content, custom waiting note). Preview limitation: the status date line and Open today follow the real clock |
| 7 | Integrated verification, colour selection, and launch preparation | In progress: production setup done (2026-12-01) — separate Frankfurt Supabase project with sign-ups off and all migrations; Vercel (fra1) with production-only variables; `prod:` scripts load `.env.prod.local` without falling back to `.env.local`; all four colours ship, default `burgundy-gold`. Live checks: sign-in page reads "For you" / "Open your surprise", `/dev/*` 404, APIs 401 when signed out, no fixture text. Creator's signed-in production test passed, then the calendar was reset and republished. Remaining: full acceptance checklist, polish, recovery checklist |
| 8 | Launch and day-by-day real content | Live — publishing daily (launched 2026-12-01): day 1 (letter with cow drawing, then the note) published as ready; days 2–24 are placeholders; recipient password issued by the creator. 2026-12-07: eight more extra games (guess word, word search, decode thoughts, wish stars, constellations, maze, flip book, find it) and reworked escape room, tarot, whack-a-mole and vault, all usable as day activities, with a 3-minute Skip and hearts on whack-a-mole and the vault; day 8's activity still to be chosen; 2026-12-08: reworked six extra games: a dense, hard Christmas find-it scene (`scene: christmas`, 28 listable things, ~180 tappable), two-page scrapbook flip book with mixed photos/notes/YouTube songs, twistier maze with a walled one-door finale and a `classic` dense mode, a rubber-duck constellation, a custom whack-a-mole decoy, and custom decode pictures; all additive, published days validate unchanged |

### Phase 1 — Project foundation and content contracts

**Objective:** establish a runnable, maintainable application without asking for personal content.

**Build**
- Initialize the Git repository if absent, then scaffold Next.js App Router with React, TypeScript, CSS Modules, and npm. Preserve the planning documents, shared instructions, and all four supplied references.
- Establish the selected animation, validation, and test tooling. Pin compatible supported dependencies in the lockfile and document the Node runtime used.
- Add commands for development, production build, linting, type checking, unit tests, and browser tests. Explain setup in a concise developer README.
- Define the shared configuration, day, progress, theme, game, and session types from section 3, including all six game types and four theme IDs.
- Create a clearly labelled synthetic fixture set and a 24-slot draft template. Keep committed examples separate from gitignored private content, media, credentials, and local environments.
- Define theme tokens, application layout boundaries, and a development-only fixture viewer. It must use synthetic data and must not become an unauthenticated production route.

**Exit checks**
- Clean installation, development startup, type checking, linting, and production build succeed.
- Fixture validation accepts valid draft data and identifies malformed day/game configuration.
- Shared commands and environment-variable names are documented without real secrets.
- No personal content or application credentials have been requested or fabricated.

**Phase report (in chat):** runnable foundation, content contracts, fixture location, commands/results, and Phase 2 prerequisites.

### Phase 2 — Authentication, private data, and daily access

**Depends on:** Phase 1.

**Build**
- Add versioned database migrations for calendar/day content, progress, application sessions, and durable login throttling. Apply least-privilege access policies and private media storage.
- Implement the pre-provisioned recipient login, protected server-managed cookies, seven-day application sessions, refresh handling, current-device/global logout, and recovery procedure.
- Implement the common authorization layer used by every protected route and data operation. Keep public registration disabled.
- Derive UTC unlock timestamps from the configured year and timezone and compare against trusted database time. Enforce cumulative access: past days remain available, future days remain locked.
- Separate non-spoiling calendar metadata from protected day content and media delivery. Prevent private response caching and future-content prefetch leaks.
- Add an isolated development/staging database workflow and safe seed commands. Provide deployment/environment configuration instructions; do not provision paid resources without an existing authorized setup.

**Exit checks**
- Valid login works; invalid login, expired/revoked sessions, and excessive attempts are handled correctly.
- Anonymous/direct API and database requests cannot access protected content. Authenticated requests cannot retrieve future days or their media.
- Midnight, timezone, before-season, after-season, and device-clock-tampering cases pass.
- Credentials stay out of client bundles, fixture files, logs, and Git history.

**Phase report (in chat):** migrations, access-control tests, environment setup, remaining external prerequisites, and Phase 3 next steps.

### Phase 3 — One complete daily flow and synchronized progress

**Depends on:** Phase 2.

**Build**
- Implement a functional calendar with locked, available, and opened states using neutral content.
- Complete one flow: login → open an available day → reveal a message → save progress → return to the cabinet.
- Show the date, opened-day count, next-unlock countdown, and Open today control using server-supplied timing.
- Implement atomic/idempotent progress updates, the specified 8-second visible-tab refresh, and refetch on focus/reconnection.
- Include loading, empty/draft development, authentication-expiry, network-error, and save-retry states. A failed save must be visible.
- Track whether the first introduction has been completed or skipped; prepare the shared state for Phase 4's animation.

**Exit checks**
- Two independent browser sessions see the same opened/revealed state within the specified synchronization interval.
- Refreshing, retrying, concurrent actions, and stale clients cannot erase progress or inflate the count.
- Midnight updates the correct drawer; client-side clock changes cannot bypass access.
- Error/recovery states preserve usability without claiming an unsaved action was synchronized.

**Phase report (in chat):** demonstrable daily flow, two-session test evidence, and the state/interface contracts Phase 4 must preserve.

### Phase 4 — Christmas scene, animation, and four colour variants

**Depends on:** Phase 3.

**Build**
- Produce the original layered visual assets: blurred romantic snowy village, legible heart-decorated tree with heart topper, tactile cabinet, and an artistic, abstract foreground dove.
- Implement all four reference-based cabinet themes with the creator/development comparison selector. Apply tokens consistently across the closed cabinet, open cabinet, expanded drawer, controls, and all day states.
- Build the four-column/six-row layout for desktop and phone, with responsive side panels, adequate target sizes, visible status, and room for the dove.
- Implement the closed-cabinet password screen and panel-opening sequence on every successful login: roughly 2.4 seconds first-ever, 0.8 seconds on later logins, plus reduced-motion behavior.
- Implement the drawer zoom/content stage, reverse transition, focus management, and closed opened-day drawers with gold heart seals and warm glows.
- Add the dove's quiet idle motion and small look-toward-drawer response; gentle snowfall, window flicker, sparkles, and depth movement.
- Add the optional piano loop, subtle drawer sounds, reveal chime, and separate sound controls. Use original or licensed assets and record their provenance.
- Keep all theme previews and decorative effects independent of authentication, server locks, and saved progress.

**Exit checks**
- Visually inspect the actual rendered app at 360 px, 390 px, tablet, and 1440 px widths in all four themes.
- Check closed/open/expanded and locked/available/opened states; the ivory theme must retain readable numbers and controls.
- First and subsequent login sequences work across devices without replaying on every refresh or drawer return.
- Reduced motion, keyboard focus, hidden-tab pausing, muted startup, and audio playback rejection work.
- The scene clearly contains heart ornaments, a heart topper, and the perched dove; no screenshot chrome or repeated drawer numbers is copied from reference images.

**Phase report (in chat):** working theme comparison, desktop/mobile captures, asset provenance, known visual issues, and Phase 5 next steps. Do not choose the final colour for the user.

### Phase 5 — Six reusable mini games

**Depends on:** Phases 3–4.

**Build**
- Implement memory matching, trivia, word arrangement, hidden objects, swap-tile picture puzzle, and heart-tree decorating according to section 2.
- Mount each game inside the same expanded-drawer stage, with consistent instructions, Hint where applicable, Skip to message, Replay, and Back controls.
- Use synthetic questions, phrases, images, and answers. Per-day game content must come from the content contract rather than component source.
- Support touch, pointer, and keyboard interaction; provide tap alternatives to dragging.
- Persist completion/skipping and final tree placement as specified. Replays and skips must not downgrade a completed day.

**Exit checks**
- Every game has a tested completion path, skip path, and replay path.
- Selected hints and correct answers work without timers, lives, or permanent failure.
- The three-by-three swap puzzle is solvable; the tree accepts any valid arrangement of five ornaments.
- Games fit phone screens and preserve focus, readable text, navigation, and synchronization.

**Phase report (in chat):** six usable game engines, fixture coverage, interaction checks, and Phase 6 next steps.

### Phase 6 — Easy customization and creator tooling

**Depends on:** Phase 5; do not require real content.

**Build**
- Finalize the small YAML settings file and numbered Markdown day files, with documented optional frontmatter and safe Markdown rendering.
- Supply blank templates for all day/activity types, plus separate complete synthetic fixtures for testing.
- Implement `content:validate` and `content:publish`. Validate everything before publishing, report filename/day/field errors, and update records by stable ID without resetting progress.
- Support private media uploads, missing-asset feedback, optional-media omission, and non-destructive repeat publication.
- Provide draft preview with simulated dates against an isolated development database. Keep production unable to invoke date/authorization bypasses.
- Write a short creator guide covering settings, messages, images, game fields, local preview, publication, account setup/recovery, and reuse for another couple.

**Exit checks**
- A second fictional couple can personalize the full fixture calendar using only documented settings, Markdown, and media files.
- Draft validation permits unfinished authoring; production publication of a day marked ready rejects missing messages, incomplete selected games, and missing assets, and rejects duplicate days for the whole configuration. Publishing one ready day succeeds while later days remain drafts.
- A day past its unlock time but not yet published stays fully locked: its drawer cannot be opened, the server returns no day content, selecting it shows only the warm "wait for your gift" note, and it is not counted as opened.
- Repeated publication preserves progress and avoids deleting unrelated media.
- Private content is absent from committed examples, public files, application bundles, and logs.

**Phase report (in chat):** tested templates/commands, creator guide, and Phase 7 next steps. Real content remains deferred.

### Phase 7 — Integrated verification, colour choice, and launch preparation

**Depends on:** Phases 1–6.

**Build and review**
- Run the complete acceptance checklist below against the integrated application using synthetic data.
- Check the four themes with the same scene, fixtures, state, and device sizes; all four ship. Record the creator's default `appearance.theme`.
- Finish responsive, accessibility, motion, audio, performance, and error-state refinements. Lazy-load games/heavy media and prevent unnecessary background animation work.
- Prepare Vercel and Supabase production configuration, private deployment settings, migrations, account provisioning instructions, and a rollback/recovery checklist. Keep staging fixtures separate from production data.
- Verify that the production build has no development unlock bypass, exposed configuration, public personal-media path, or secret-bearing logs.

**Exit checks**
- All applicable acceptance checks pass, with actual results recorded in the phase report and completion reflected in the plan's phase-status table.
- All four colourways work in the production build; the creator's default `appearance.theme` is recorded.
- The complete system is ready for personal content, and the creator can follow the customization guide without editing components.
- No invented personal messages or real secrets were added as shortcuts.

**Phase report (in chat):** test evidence, default theme, production setup status, and the exact content inputs needed for Phase 8.

### Phase 8 — Launch and day-by-day personal content

**Depends on:** Phase 7. This is the final project phase; it continues through December 24.

**Complete**
- Ask the creator for the actual names, year/timezone confirmation, and the content of every day that has already unlocked (or unlocks within the next day) at launch. Later days' messages, optional media, activity assignments, game questions/answers/hints, and finale content are supplied one day at a time, shortly before each unlocks.
- Help populate the private settings and Markdown files through the documented workflow. Do not invent memories or write private details into shared agent notes.
- Validate and preview each day's content across phone and desktop before publishing it, and fix only issues revealed by the real content.
- Publish the launch-ready days and private media, provision the recipient's strong password, and deploy the production site under the creator's release instruction. Then publish each later day as the creator supplies it, without redeploying the interface or resetting progress.
- Confirm the real date locks, password protection, default theme and theme switching, clean recipient progress, and cross-device behavior. Keep review/testing progress isolated from the recipient's records.
- Provide the creator with final customization, recovery, and maintenance instructions. Credential delivery remains private and outside source control.

**Exit checks**
- By December 24, every numbered day has been published as ready before or at its unlock, optional assets load, selected games use the intended content, and no draft/fixture content was ever shown in production.
- Production login, current-date access, future-day denial, and synchronization pass a smoke check.
- The creator has the final URL and knows how to update content without rebuilding the interface.

**Phase report (in chat):** release status, checks performed, operational instructions, and any genuine remaining issue. Mark the phase "Live — publishing daily" after launch, and complete only once day 24 is published.

### Starter prompt for Claude — Phase 1 only

> Work in D:\Advent calendar. Read AGENTS.md, PLAN.md, PRODUCT.md, HANDOFF.md, and the supplied references. Implement Phase 1 of PLAN.md only. Preserve the finalized product/UI decisions and all four theme options. Use clearly labelled neutral fixtures; do not request or invent real 24-day content. Complete Phase 1's exit checks, update the phase-status table in PLAN.md with what actually passed, and report the changes, verification, blockers, and Phase 2 prerequisites in chat. Update HANDOFF.md only if I explicitly ask before switching agents. Do not begin Phase 2 in this request.

### Required acceptance tests

- **Password protection:** logged-out visitors cannot obtain messages, game data, personal media, or progress through pages or direct requests.
- **Session handling:** expiry, current-device logout, global logout, and password recovery behave correctly across two devices.
- **Login abuse:** throttling persists across application instances and returns generic errors.
- **Date boundaries:** check immediately before and after midnight, before December 1, after December 24, and from devices in different timezones.
- **Spoiler protection:** future content is absent from initial HTML, JavaScript bundles, prefetches, API responses, and public media.
- **Clock tampering:** moving the device clock forward has no effect on access.
- **Synchronization:** opening and completing a day on one device appears on the other within 10 seconds while active, or immediately on return.
- **Concurrent actions:** repeated requests and stale devices do not erase progress.
- **Connection failures:** failed saves are visible and retryable; unavailable servers never trigger an unlock fallback.
- **Games:** each activity supports completion, hints where applicable, skipping, replay, and touch controls.
- **Login animation:** the first successful login plays the longer cabinet opening; later successful logins on either device play the shorter opening. Reloads and drawer returns within the same session do not restart it. Reduced motion works without changing authentication or progress.
- **Drawer reveal:** the chosen drawer expands into the content stage; returning reverses the transition, preserves cabinet position, and restores focus. Text and game controls remain readable and usable on both device sizes.
- **Dove and opened-day appearance:** the dove stays perched with restrained idle motion and looks toward opened drawers; reduced motion uses a still pose. On return, opened drawers are closed, clickable, and marked with readable gold heart seals/glows synchronized across devices.
- **Audio:** music and effects are on by default (music starts on sign-in); nothing plays without a user action, have separate controls, pause in hidden tabs, and recover gracefully from playback restrictions. Effects do not accumulate on repeated input.
- **Accessibility:** keyboard operation, visible focus, dialog focus management, readable contrast, reduced motion, and no audio before a user action (music begins with the sign-in click).
- **Responsive quality:** visually inspect 360 px and 390 px phones, tablet, and 1440 px desktop; preserve the four-by-six drawer grid and readable visible progress/countdown, with no horizontal overflow or tiny targets. The dove remains perched visibly above the cabinet without overlapping controls; the tree's heart ornaments and heart topper remain recognizable.
- **Customization:** a second fictional couple can replace names, messages, language, photos, and game content using only documented settings and Markdown files, without editing components or escaping message paragraphs as JSON. Draft placeholders work during development; publishing a day as ready rejects incomplete content, while unpublished future days stay unrevealed.
- **Theme comparison:** all four cabinet colourways render the same scene and functionality across closed/open/expanded and locked/available/opened states on phone and desktop. Theme switching preserves progress, game state, sessions, and date locks; text and numbers stay readable. All four are available in production; the creator's `appearance.theme` is the default until the recipient picks another.
- **Publishing:** content updates preserve existing progress; invalid configurations fail before publication.
- **Production readiness:** type checking, linting, tests, and production build pass; production cannot enable the development unlock bypass.

The finished result should feel like a personal, beautifully crafted Christmas gift, while the underlying template remains straightforward for another creator to personalize and deploy.
