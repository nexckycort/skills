# AGENTS.md

Guidance for AI coding agents that work in this repository.

## Overview

A collection of public skills. People install each one alone with `npx skills add nexckycort/skills`, so a skill can only depend on files inside its own folder.

```
skills/
  {skill-name}/       # kebab-case, same as `name` in SKILL.md
    SKILL.md          # required: when to use the skill and how
    scripts/          # optional: tools the agent runs
    references/       # optional: details loaded on demand
    assets/           # optional: templates and files for the result
scripts/              # repository tools, not installed with the skills
```

Add `packages/{skill-name}-*` for tests or build tools that users should not download.

## Add a skill

1. Create `skills/{skill-name}/SKILL.md`:

   ```markdown
   ---
   name: {skill-name}
   description: {What it does and when to use it, with words people would type.}
   license: MIT
   metadata:
     author: nexckycort
     version: '1.0.0'
   ---
   ```

2. Add the skill to **Available skills** in the README: what it does, "Use when" examples, and requirements.
3. Run `bun run check`.
4. Install the working copy in another project and try it: `npx skills add /path/to/this/repository --skill {skill-name}`.

## Keep context small

Agents always load the name and description, and read `SKILL.md` only when the task matches.

- Keep `SKILL.md` under 500 lines and move details to `references/`.
- Link references directly from `SKILL.md`, and say when to read each one.
- Prefer scripts over long code blocks. Running a script only adds its output to the context.

## Scripts

- Write TypeScript for Bun. Use POSIX `sh` only to install tools or start other scripts.
- Support Linux and macOS.
- Download tools only when they are missing, pin their versions, and verify checksums.
- Ask before using `sudo`. Never change the shell configuration of the user.
- Start each script with a comment that shows how to run it.
- Do not include private data, absolute paths, or files without a compatible license.

## Versions

Raise `metadata.version` when a skill changes: patch for fixes, minor for new features, major when existing projects need changes.

## Checks

`bun run check` checks types, and `scripts/validate.ts` checks names, descriptions, links, length, and the README entry. CI also runs ShellCheck.

## Commits

Use `type(skill-name): summary`, with `feat`, `fix`, `docs`, `refactor`, `test`, or `chore`.
