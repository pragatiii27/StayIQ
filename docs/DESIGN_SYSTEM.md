# STAYIQ — Design System (v2)

**Direction:** calm, light, hotel-grade. Think a well-run hotel lobby, not a tech demo. Product screens first, decoration last. One palette across the public site, guest app, staff app and manager dashboard.

Tokens: `src/app/globals.css`. Components: `src/components/ui.tsx`.

## Colour

| Token | Hex | Use |
|---|---|---|
| paper | `#f6f3ed` | page background |
| surface | `#ffffff` | cards |
| sand | `#ede7dc` | hovers, subtle fills |
| line | `#e2dbce` | borders |
| ink / ink-2 / muted | `#1b1a17` / `#47433c` / `#6b645a` | text |
| forest / forest-2 | `#1e3a32` / `#2b5145` | primary actions, brand |
| brass / brass-ink | `#a88454` / `#765a32` | accent fills / accent text |

Request states (text on tinted background, always with a label):
received `#8a5a12/#fbf0da` · working `#2a5784/#e5eef7` · done `#2b6646/#e3f0e8` · urgent `#a73a28/#f8e3de` · paused `#5d5a54/#ecebe8`.

**Contrast (computed, WCAG):** muted on paper 5.3 · ink-2 on paper 8.9 · brass-ink on paper 5.8 · white on forest 12.3 · every status pair ≥ 5.2. Brass `#a88454` is for fills/dots only, never text.

## Type

| Role | Font | Notes |
|---|---|---|
| Display | Instrument Serif (self-hosted, OFL) | page titles, hero, guest greeting |
| UI | Manrope variable (self-hosted, OFL) | everything else |
| Numbers | Manrope + `.num` (tabular) | counts, times, refs |

## Components

Button (primary / secondary / ghost / danger), StatusBadge (guest wording: "Received"), PriorityBadge (only *high* and *urgent* get colour — normal work stays quiet), Card, Avatar, Empty, Logo. Dialogs use native `<dialog>` (focus trap + Esc for free).

## Principles

1. **Each screen answers one question.** Guest home: "what can I get, and where's my request?" Staff queue: "what do I do next?" Manager: "how are we doing, and what changed?"
2. **Urgency is the only loud thing.** Urgent = red bar + badge + alert line. Everything else is calm.
3. **Two taps for staff.** Accept → Done straight from the list; details are optional.
4. **Never colour alone.** Every state has a label; charts have a table view.
5. **Motion only for feedback.** New request flash, toast, fade-in. No scroll effects.
6. **Mobile-first for guests** (bottom tab bar, big targets). Staff app works on phones and tablets.
