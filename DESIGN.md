# Design system

Built with the skills in `.claude/skills/` (`frontend-design`, `design-taste-frontend`, `taste-copywriting`, `awesome-design-md`).
Tokens: `frontend/src/styles/_variables.scss`. Components: `_mixins.scss`. Type roles: `_typography.scss`. Public-page chrome: `_public.scss`.

## Reference

The structure follows **Cal.com** from `awesome-design-md` (`design-md/cal/DESIGN.md`), chosen because it is also a booking product:

- white canvas, one strong primary colour, light-grey surfaces for grouped content;
- the product itself is the hero picture (here: a live card of a doctor's free times, read from the real availability API);
- feature cards show the real UI in miniature instead of illustrations;
- hierarchical radii, a segmented control for filters, a light CTA well and a dark footer that closes long pages.

Colour and type are the clinic's own, not Cal.com's.

## Colour

| Token | Hex | Use |
|---|---|---|
| ink | `#14171C` | headings, primary text, prices |
| body | `#3A4049` | long text |
| muted (`sage`) | `#6A707A` | labels, secondary text |
| primary (`pine`) | `#1F3F8C` | primary buttons, links, focus, free time slots |
| primary-tint | `#EBEFF8` | selected / active states |
| canvas | `#FFFFFF` | page and cards |
| bone | `#F7F8FA` | app background, sidebar, soft bands |
| surface | `#F3F4F6` | wells, segmented-control track, badges |
| line / line-strong | `#E6E7EA` / `#D3D5DA` | hairlines / input borders |
| dark | `#11151C` | footer, ticket stub |
| success / pending / danger | `#17784A` / `#965C00` / `#C0392B` | status only |

## Type

| Role | Face | Size / line-height |
|---|---|---|
| display-xl (home hero) | Readex Pro 600 | 60 / 1.2 |
| display-md (section titles) | Readex Pro 600 | 36 / 1.3 |
| display-sm (page titles) | Readex Pro 600 | 28 / 1.35 |
| title-lg / md / sm | Vazirmatn 600–700 | 22 / 18 / 16 |
| body | Vazirmatn 400 | 15–16 / 1.7 |
| caption | Vazirmatn 500 | 12–13 |

Persian is never letter-spaced. Dates are shown in the Persian calendar with Persian weekday names.

## Spacing and shape

- 4px base: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64; 96 between public-page sections.
- Radius: 8px buttons, inputs and nav items; 12px cards; 16px the hero product card; pill for segmented controls and badges; round avatars.
- Elevation: hairline borders first. A 1px shadow on cards, a soft float only on the hero card, a deep one on modals.

## Components

- **Button**: 40px high (48px `lg` on public pages). Primary is solid pen blue; secondary is white with a hairline; text button for low-emphasis nav.
- **Input**: 42px, 8px radius, 3px primary focus ring.
- **Segmented control** (`app-pill-toggle`): grey pill track, chosen option is a white pill.
- **Badge**: grey pill, 12px semibold; status badges use the status colours.
- **Card**: white, hairline, 12px, 24px padding; hover raises the border and shadow slightly.
- **Date chip**: weekday, Persian day number, month; chosen day is solid ink.
- **Time slot**: white, hairline, pen-blue numerals; chosen slot is solid pen blue.
- **App shell**: grey sidebar, active item is a white raised pill; white main area with a quiet top bar.

## Copy

Plain, specific Persian. Buttons name the action ("دیدن ساعت‌های خالی", "گرفتن نوبت", "ادامه رزرو"). No slogans, no invented numbers or claims.

## Avoid

Gradients, glow, eyebrow labels above headings, floating badge chips, decorative stats, scroll-reveal on every section, emoji icons, one colour per number on dashboards.

## Home page: the clinic's day

The multi-doctor home opens on a timetable instead of a marketing hero (`home/day-board`):

- one row per doctor on a shared time axis for the chosen day; every free time from the availability endpoint is a tile that opens the booking page for that doctor, day and time (through sign-in);
- free tiles are **firuzeh** `#0B7A80` on a **mist** `#F3F6F7` track, laid edge to edge like tilework; hover and focus turn a tile lapis (the primary) and show its time in an ink tag;
- a **saffron** `#C98A0B` line marks "now" on today's board; past times are not shown;
- on phones each row becomes a strip of time tiles that scrolls sideways;
- the only display type is the headline, in **Reem Kufi** 700, a Kufic face drawn on the same square grid as the tiles. Section titles stay in the system's display face.

The gradient hero, gradient CTA band and doctor card grid were removed from this page; the board carries the doctors, and the account prompt sits under the FAQ intro.
