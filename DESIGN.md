# Design system

One identity for the whole site, public pages and signed-in panels alike: **kashi**, the star-and-cross tilework (shamseh va chalipa) of Persian buildings. The ground left between four eight-point stars is a cross, so the pattern belongs to a clinic.

Tokens: `frontend/src/styles/_variables.scss`. Pattern, star and lapis field: `_kashi.scss` (the drawing itself is `--kashi` in `styles.scss`). Components: `_mixins.scss`. Type: `_typography.scss`. Public-page chrome: `_public.scss`.

## Colour: each tile colour has one meaning

| Token | Hex | Meaning |
|---|---|---|
| `lapis` | `#122C78` | large fields: hero, side rail, sign-in wall, ticket stub |
| `pine` (primary) | `#1D3F9E` | actions, and what you chose or booked |
| `firuzeh` | `#0B7A80` (tint `#DDF1F0`, on lapis `#4FD1C5`) | a free time, or a doctor available |
| `saffron` | `#C98A0B` (on lapis `#F2B632`) | now, or waiting for someone |
| `ink` / `body` / `sage` | `#0F1B33` / `#34415B` / `#5C6880` | headings / text / secondary text |
| `canvas` / `bone` / `surface` | `#EEF2F5` / `#F5F8FA` / `#EBF0F4` | panel background / soft bands / tracks |
| success / danger | `#17784A` / `#C0392B` | status tags only |

## Type

- **Kufam** 700: page titles, section titles, doctor names, big times. A Kufic face with full Persian letters. Common ligatures are off.
- **Vazirmatn**: everything else, and every digit inside a Kufam heading (`Clinic Figures` in `styles.scss`), because Kufam's Persian zero is a small dot.
- Both are served from the site itself through `@fontsource-variable`. No request goes to Google Fonts.
- Persian is never letter-spaced.

## Devices

- **Lapis field** (`kashi-field`): text on the reading side, tiles fading in on the far side. At most one per screen, for the most important thing: the hero, the patient's next visit, the admin's day.
- **Board**: doctors as rows, the day as a time axis. Public (`home/day-board`) shows free times; `shared/schedule-board` shows booked visits on the admin dashboard and the doctor's day. On phones both become rows of readable tiles.
- **Khatam**: an eight-point star with a number, only for real sequences (booking steps, what happens after choosing a time).

## Layout

- Public pages open with a lapis nav that joins the field below it. A white panel (board, booking card) is set into the lower edge of the field.
- Panels: lapis rail on desktop, bottom tab bar on phones.
- Booking: steps on one side, a sticky summary with price and the main button on the other. On phones the summary is a bar above the tabs.
- Radius: 4px tiles, 6px tags, 8px buttons and inputs, 14–16px panels.
- One main button per row. Cancelling is red text and never filled.

## Motion

One entrance on the site: the free tiles on the home board are laid in the order of the day. Everything else moves only in answer to a click or hover. `prefers-reduced-motion` turns it all off.

## Copy

Plain, specific Persian. Buttons name the action. No slogans, invented numbers or claims.
