# DESIGN.md: Zhytomyr Polytechnic Student Cabinet Redesign

> Reading this as: daily-use university student portal extension for Zhytomyr Polytechnic students, in an architectural academic brand language grounded in `media.ztu.edu.ua`, dial ENERGY 2 / RHYTHM 2 / MOTION 2.

## Direction (5-line brief)

- **Product:** Browser extension (MV3) that unifies all 17 pages of `newcabinet.ztu.edu.ua` into one cohesive, accessible student workspace.
- **Use:** Checked multiple times a day on desktop laptops and phones between lectures to look up schedules, grades, payment details, and academic documents.
- **Character:** Architectural, direct, academic, crisp.
- **The bright spot:** Content-driven status and primary action per screen (today's column in Schedule, grade score in Session, amount due in Payments), while the navigation shell stays calm and structured.
- **Signature:** Official Zhytomyr Polytechnic geometric triad accent (blue `#224A98`, orange `#EE781C`, green `#4CAD3B`) paired with a sharp 3px `#EE781C` underline beneath major page titles, directly echoing `media.ztu.edu.ua`.

## Dials

`Dial: ENERGY 2 / RHYTHM 2 / MOTION 2`

- **ENERGY 2 (Balanced):** Distinct Polytechnic navy navigation rail and crisp typographic headers, keeping the working area calm and scannable.
- **RHYTHM 2 (Consistent with purposeful breaks):** Shared structural shell across all 17 pages, while each page adapts to its content shape (timetable grid, data table, structured form, payment ledger, clean empty state) rather than repeating one card template.
- **MOTION 2 (Purposeful transitions):** Named property transitions (`transform`, `opacity`, `background-color`, `border-color`) for drawer open/close, command palette, theme switch, tab/week switching, and focus feedback. No loops, no bounce, full `prefers-reduced-motion: reduce` support.

## Color Tokens (WCAG AA Verified)

Source: Official brandbook `https://media.ztu.edu.ua/` (`#224A98`, `#4CAD3B`, `#EE781C`, `#E53E23`).

### Light Theme (default, per brandbook white/light-grey background rule)
- Canvas: `#F4F6FA`
- Surface: `#FFFFFF`
- Surface Subtle: `#EDF1F7`
- Header Rail Navy: `#152952` (primary navigation bar; white text 14.28:1, muted `#B8CBEB` 8.69:1)
- Rail Accent Orange: `#F58220` (active category icon on navy, 5.5:1)
- Sub-Rail: `#FFFFFF` with `#4B5870` tabs (7.17:1); active tab `#141D2E` (16.87:1)
- Sub-Rail Hairline: `#D8E0EC` (1px)
- Primary Brand Blue: `#224A98` (8.40:1 on white)
- Primary Hover Navy: `#173A80` (10.75:1 on white)
- Accent Orange (fill / decorative underline / active rail bar): `#EE781C` (5.89:1 with `#141D2E` ink)
- Accent Orange Text/Border on White: `#C85A08` (borders >= 3.6:1) / `#B54D05` (text 5.21:1)
- Success Green: `#4CAD3B` brand / `#1E6B15` text on `#EDF8EB` (6.07:1)
- Danger Red: `#E53E23` brand / `#C52911` text on `#FFFFFF` (5.68:1) / `#B3240E` on `#FEF0EE` (5.96:1)
- Ink Primary: `#141D2E` (16.87:1 on white)
- Ink Secondary: `#4B5870` (7.17:1 on white)
- Structural Hairline: `#D8E0EC`
- Interactive Control Border: `#78849B` (>= 3.6:1 on white, WCAG 1.4.11)

### Dark Theme (real navy-slate palette, not grey inversion)
- Canvas: `#0E1420`
- Surface: `#151E30`
- Surface Subtle: `#1C2740`
- Sub-Rail Deep: `#1E293B` (`#BAC6DA` tabs 8.48:1, active `#EEF2F9` 13.03:1)
- Primary Blue Light (links/active): `#7FA7FF` (7.04:1 on `#151E30`)
- Primary Button Fill: `#224A98` with `#FFFFFF` ink (8.40:1)
- Accent Orange: `#F59445` (7.30:1 on `#151E30`)
- Success Green: `#6FD060` (8.62:1 on `#151E30`)
- Danger Red: `#FF7966` (6.49:1 on `#151E30`)
- Ink Primary: `#EEF2F9` (14.84:1 on `#151E30`)
- Ink Secondary: `#A4B2C9` (7.77:1 on `#151E30`)
- Structural Hairline: `#25334F`
- Interactive Control Border: `#5F7496` (>= 3.3:1 on `#151E30`)

## Typography

- **Family:** `Montserrat` (bundled/loaded with clean system fallback `-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`) per `media.ztu.edu.ua`.
- **Weights:** Regular (400) for body, Medium (500) for navigation/labels, SemiBold (600) for controls and subheadings, Bold (700) for page titles.
- **Scale:** Fluid `clamp()` headings (`h1`: `clamp(1.375rem, 1.15rem + 0.9vw, 1.75rem)`), `15px` body on desktop, `16px` minimum on form inputs to prevent mobile browser auto-zoom.
- **Numbers:** `font-variant-numeric: tabular-nums` on grades, timetable hours, dates, credits, and UAH payment amounts.

## Radius, Elevation, and Spacing

- **Spacing scale:** 4 / 8 / 12 / 16 / 24 / 32 px.
- **Radius nesting:** Shell edges `0px` (full viewport); panels/cards `12px`; inputs/buttons `8px`; status tags `6px`. No uniform pill-everything.
- **Elevation:** Flat layered surfaces by default; shadow reserved strictly for floating modals, dropdowns, and the `Ctrl+K` command dialog.

## Major Decisions Log (R-31)

1. **Color:** Derived directly from Zhytomyr Polytechnic brandbook (`#224A98`, `#EE781C`, `#4CAD3B`, `#E53E23`), replacing the site's inconsistent muddy purple `#221d46` and Tailwind blue-purple slop.
2. **Typography:** `Montserrat` matches the official university brandbook; `tabular-nums` keeps grades, hours, and payment columns aligned vertically.
3. **Layout:** Full-viewport architectural shell with a sticky two-level header rail (60px primary bar, 44px contextual sub-rail) replaces the sidebar, so the weekly schedule and academic tables use the full screen width.
4. **Mobile navigation:** Below 1024px the rail folds to labelled icons (schedule keeps its name), the sub-rail scrolls horizontally, and the «Інше» popover becomes a sheet under the header (44px tap targets, zero horizontal overflow).
5. **Icons:** Uniform crisp 1.75px stroke inline SVG icons in the sidebar (unique per destination) fix the host site's bug where 3 routes shared an identical circle icon.
6. **Motion:** Limited to purposeful state transitions (`popover`, `modal`, `theme`, `command-dialog`, `tabs`) using `transform`/`opacity`/`color` with `prefers-reduced-motion` fallback.
