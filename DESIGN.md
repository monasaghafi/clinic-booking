# Design system

One identity for the whole site, public pages and signed-in panels alike: **kashi**, the star-and-cross tilework (shamseh va chalipa) of Persian buildings. The ground left between four eight-point stars is a cross, so the pattern belongs to a clinic.

Tokens: `frontend/src/styles/_variables.scss`. Pattern, star and lapis field: `_kashi.scss` (the drawing itself is `--kashi` in `styles.scss`). Components: `_mixins.scss`. Type: `_typography.scss`. Public-page chrome: `_public.scss`.

## Colour: haft-rang, the seven colours of the tile wall

Each colour has one meaning, on every screen.

| Token | Hex | Meaning |
|---|---|---|
| `lapis` | `#17247E` | large fields: hero, side rail, sign-in wall, ticket stub. Always lit from a corner (`$lapis-depth`), never flat |
| `pine` (primary) | `#2441C0` | actions, and what you chose or booked |
| `firuzeh` | `#08807F` (tint `#DAF3F0`, on lapis `#45DACB`) | a free time, a doctor available, an in-person visit |
| `saffron` | `#C98A0B` (tint `#FDF0D5`, on lapis `#FFC145`) | now, or waiting for someone |
| `rose` | `#C42E68` (tint `#FCE8F0`, on lapis `#FF6FA3`) | people and care: patients, heart |
| `violet` | `#6A45C4` (tint `#F0EBFC`) | online visits, skin and hair |
| `success` (pistachio) | `#2A7A3B` (tint `#E4F4E3`) | confirmed, paid |
| `danger` | `#C0341D` | failed, cancelled, delete |
| `ink` / `body` / `sage` | `#10163A` / `#363D63` / `#5B6289` | headings / text / secondary text |
| `canvas` / `bone` / `surface` | `#F1F2FB` / `#F7F7FD` / `#ECEEF9` | panel background / soft bands / tracks |

A medical field keeps its tone everywhere (`serviceTone()` in `shared/service-icon`). In markup, use the `.tone-*` classes, which set `--tone` and `--tone-bg`.

## Icons

`<app-icon name="…">`, and no other source: no emoji, no text arrows. The outlines are Lucide (ISC), drawn at 1.75 with rounded ends over a soft tint of the same colour. The list is `shared/icon/icons.ts`. A category or a state goes on a star tile (`star-icon` mixin); an icon in a button or label stands on its own. Lists with nothing in them use `<app-empty-state>`.

## Backgrounds and shadows

- **Wall light** (`<app-wall-light>`): the tile wall with a shaft of seven-colour light on it, as through an orosi window. It belongs to a lapis field marked `data-lit`.
- **Star ground** (`star-ground` and `app-canvas` mixins): faint star outlines with a little turquoise, rose or saffron light at the edges. For public bands and panel backgrounds.
- Shadows are lapis, never grey, in three heights: `$shadow-card` (resting), `$shadow-card-hover` (lifted), `$shadow-float` (over other content).

## Type

- **Vazirmatn** for everything. Headings, doctor names and big times are 700, card titles 600, text 400.
- Sizes come only from the `$fs-*` scale in `_variables.scss`: 12, 13, 15, 16, 18, 22, 28, 36, 48, 60.
- The font is served from the site itself through `@fontsource-variable`. No request goes to Google Fonts.
- Persian is never letter-spaced.

## Devices

- **Lapis field** (`kashi-field`, or `app-wall-light` where the light belongs): text on the reading side, tiles fading in on the far side. At most one per screen, for the most important thing: the hero, the patient's next visit, the admin's day.
- **Board**: doctors as rows, the day as a time axis. Public (`home/day-board`) shows free times; `shared/schedule-board` shows booked visits on the admin dashboard and the doctor's day. On phones both become rows of readable tiles.
- **Khatam**: an eight-point star with a number, only for real sequences (booking steps, what happens after choosing a time).

## Layout

- Public pages open with a lapis nav that joins the field below it. A white panel (board, booking card) is set into the lower edge of the field.
- Panels: lapis rail on desktop, bottom tab bar on phones.
- Booking: steps on one side, a sticky summary with price and the main button on the other. On phones the summary is a bar above the tabs.
- Radius: 4px tiles, 6px tags, 8px buttons and inputs, 14–16px panels.
- One main button per row. Cancelling is red text and never filled.

## Motion

- **On opening a page:** the light crosses the wall once and stays on the far side; on the home board the free tiles are laid in the order of the day. Nothing else moves by itself.
- **On scroll:** only the three booking steps, which draw themselves in order.
- **In answer to a person:** tiles near the pointer light up, stars turn one point, chosen times press in, answers unfold, the rail marker slides to the new page, the confirmation star turns in and its tick is drawn.
- Waiting is a turning star (`.star-spin`) in the button that was pressed, or a skeleton in place of a list.
- `prefers-reduced-motion` turns all of it off.

## Copy

Plain, specific Persian. Buttons name the action. No slogans, invented numbers or claims.
