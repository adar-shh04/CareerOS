# CareerOS Design System

**Status:** Canonical. This is the only design document to follow.
**Decided:** 2026-12-25
**Source of truth:** the public landing page (`apps/web/components/landing/`).

The console, sign-in and onboarding screens use the same colours, type, shapes and
controls as the landing page. A user who signs in should feel they walked further into
the same place, not into a different product.

Earlier documents in this folder describe other directions ("The Instrument", a dark
glass interface). They are kept for history and are superseded by this one.

## The idea

The landing page promises "a clearer route". The console delivers on it by always showing
where each part of a career stands and what to do next. Home is a hub, not a tracker for
any single thing. What needs the person comes first (emails, next steps, jobs to decide
on), each with a button that settles it; then one card per area, each with its current state and what last happened
there. Paper planes and the dashed route belong to the landing page. Inside the console
the content leads, and the brand shows through colour, type and shape.

## Colour

Tokens live in `apps/web/app/globals.css` under `@theme`. Use the Tailwind class, never
a hex value, and never the stock Tailwind palettes (`slate`, `blue`, `emerald`, ...).

| Token | Value | Use |
|---|---|---|
| `canvas` | `#f7fbfa` | Page background |
| `surface` | `#ffffff` | Cards, sidebar, dialogs |
| `sunken` | `#f0f6f1` | Table headers, quiet panels |
| `mint` / `mint-soft` | `#d9f3ed` / `#ecf8f5` | Selected items, icon tiles, highlights |
| `sky` | `#c5f0ed` | Header wash, always fading into `canvas` |
| `brand` | `#0fa9b4` | Primary buttons, progress, active icons |
| `brand-hover` | `#0c929c` | Primary button hover |
| `brand-deep` | `#0b737b` | Teal text and links |
| `ink` | `#12343b` | Headings, main text, dark surfaces |
| `ink-soft` | `#3c5a60` | Body text |
| `muted` | `#5e777b` | Supporting text |
| `line` / `line-strong` | `#dbe7e5` / `#c0d3d0` | Borders, dividers |
| `coral` / `coral-deep` / `coral-wash` | `#ef8068` / `#ad4630` / `#fdeee9` | Attention: gaps, due dates |
| `good` / `good-wash` | `#1d7a57` / `#e2f4ea` | Matched, complete, offer |
| `danger` / `danger-wash` | `#b3263e` / `#fcebee` | Errors, delete |

Rules:

- `brand` is a fill. Teal text uses `brand-deep`, because `brand` on white does not have
  enough contrast to read at small sizes.
- Coral means "look here". It is not decoration.
- Status is always written in words as well as coloured.

**Known trade-off:** the white label on a `brand` button matches the landing page but has
a contrast ratio of about 2.9:1, below the WCAG AA level of 4.5:1. Button labels are bold
to compensate. Darkening `brand` on both the landing page and the console would fix it.

## Type

Geist for everything. Headings are tight and medium weight, like the landing page.

| Class | Size | Use |
|---|---|---|
| `text-3xl` | 30px | Page title |
| `text-xl` | 20px | Section title |
| `text-base` | 16px | Card title |
| `text-sm` | 14px | Default body and controls |
| `text-xs` | 13px | Supporting text |
| `text-2xs` | 12px | Smallest allowed: badges, table headers |

Nothing is smaller than 12px. Labels use sentence case. Resume previews keep their own
document typography.

## Shape and spacing

- Buttons and badges are pills. Cards use a 16px radius. Fields use 8px, dialogs 20px.
- Spacing follows Tailwind's 4px scale: 16px inside small cards, 24px inside panels,
  24px between sections.
- Cards have a border and no shadow. Only floating things (dialogs, drawers, menus)
  have a shadow.
- Global element rules belong in `@layer base`. An unlayered rule overrides every
  Tailwind utility; an unlayered `* { padding: 0 }` once removed the spacing from the
  whole console.

## Shared pieces

| Class or component | Use |
|---|---|
| `btn` with `btn-primary`, `btn-secondary`, `btn-quiet` or `btn-danger`; `btn-sm` | Every button |
| `card` | A grouped object |
| `field` | Text inputs, selects, text areas |
| `PageHeader` | Title, one-line description and actions at the top of every page |
| `ConsoleShell` | Sidebar, top bar and search. Mounted once in `app/(console)/layout.tsx` |

One primary button per page header.

## Motion

- The side panel shows icons only, on every page. It opens over the page while the cursor is
  on it, or when it is reached with the keyboard, and shuts again after that.
- Check anything visible at 320, 375, 768, 1024 and 1280px before merging it.
- In CSS modules, never put selectors of different strength in one rule. The build merges them
  into `:is()`, which takes the strongest, and it then beats the phone styles.
- The top bar never moves between pages.
- Page changes: the old content fades, the new content fades in and rises slightly,
  in about a quarter of a second.
- Loading screens use the shape of the page that is coming.
- Motion answers something the user did. Nothing loops inside the console.
- `prefers-reduced-motion` turns movement off.

## Accessibility

- Every control works from the keyboard and shows a visible focus ring.
- Dialogs and drawers close with Escape.
- Touch targets are at least 40px on phones.
- Screens work from 360px wide without sideways scrolling.

## Writing

Say what things do, in the user's words: "Add a job", not "Ingest". Avoid internal
terms such as canonical, deterministic, telemetry and evidence baseline. Errors say what
happened and what to do next.
