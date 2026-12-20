# Project skills

Design skills vendored for the redesign. Claude Code picks them up automatically from `.claude/skills/`.

| Skill | Upstream | Commit |
|---|---|---|
| `design-taste-frontend` (taste-skill 2.6) | https://github.com/Leonxlnx/taste-skill | bada7b7 |
| `taste-copywriting` | https://github.com/Leonxlnx/taste-skill | bada7b7 |
| `frontend-design` | https://github.com/anthropics/skills/tree/main/skills/frontend-design | c82f95b |
| `web-design-guidelines` | https://github.com/vercel-labs/agent-skills | 18e8440 |
| `writing-guidelines` | https://github.com/vercel-labs/agent-skills | 18e8440 |
| `awesome-design-md` | https://github.com/VoltAgent/awesome-design-md | f263c87 |

From `vercel-labs/agent-skills` only the two framework-neutral skills are installed: the rest are for React, React Native and Vercel deploys, which this Angular app does not use.

`awesome-design-md` is not a skill upstream (it is a collection of DESIGN.md files), so it got a small `SKILL.md` wrapper.

## taste-skill assets

taste-skill ships a 112 MB `assets/` folder (stock photos, scenes, icon packs). It is not committed, to keep the repo small. The skill's guidance, references, library and scripts work without it; only the kit workflow and the asset picker need it. To fetch it:

```sh
./.claude/skills/fetch-taste-assets.sh
```
