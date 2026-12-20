# Design language

Written with the `frontend-design`, `design-taste-frontend` and `awesome-design-md` skills in `.claude/skills/`.
Tokens live in `frontend/src/styles/_variables.scss`.

## Idea

A clinic's paper appointment book and prescription pad: pen-blue ink on plain paper, ruled lines.
Pages open on the task (the list of doctors, the doctor's price list), not on a marketing hero.

## Colour

| Name | Hex | Use |
|---|---|---|
| Ink | `#1E2329` | text |
| Pen blue | `#1F3F8C` | buttons, links, the active tab, the chosen time |
| Paper | `#F2F2EF` | page background |
| White | `#FFFFFF` | panels and lists |
| Line | `#E0E0DA` / `#C4C5BE` | rules between rows, input borders |
| Money | `#8A5A12` | prices only |
| Stamp red | `#B0362B` | cancel, errors |

No gradients, no teal, no per-number rainbow colours.

## Type

- Headings: **Noto Naskh Arabic** 600/700, the letterforms of printed Persian.
- Interface and body: **Vazirmatn** 400–700.

## Layout rules

- Lists of doctors and services are ruled rows in one white panel, not card grids.
- Radii: 6px controls, 8px panels. Lines separate things; shadows only on floating layers.
- No eyebrow labels above headings, no floating badges, no decorative stats, no scroll-reveal animation.
- Section headings sit in a narrow column beside their content on wide screens.

## Copy

Plain, specific Persian. Buttons say what happens ("دیدن ساعت‌های خالی", "گرفتن نوبت"). No slogans, no claims the product can't back.
