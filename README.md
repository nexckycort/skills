# Skills

A collection of skills for AI coding agents. Skills are packaged instructions and scripts that extend what an agent can do.

They follow the [Agent Skills](https://agentskills.io/) format and work with Claude Code, Codex, Cursor, and other agents.

## Available skills

### [ui-motion-video](skills/ui-motion-video/SKILL.md)

Creates animated product demos with a 3D phone, laptop, or browser window. Everything is code, so each video can be edited and rendered again.

**Use when:**

- "Make a demo video of my app"
- "Create a reel for this website"
- "Turn this screen recording into a launch video"
- "Design a cover for the reel"

**Includes:**

- 3D devices with motion blur, interface cards that lift off the screen, and animated type
- Vertical and horizontal MP4 at 30 fps, renders that continue after an interruption, fast drafts, and matching covers
- Example films to start from: app, website, both together, product suite, and photo app
- Sound effects synthesized and mixed with one command, tools to find the beat of a song and cut out people, and a check of the final video for flashes, sound level, and sync
- A setup script that downloads whatever is missing

**Requirements:** Linux or macOS. Windows is not supported.

## Installation

```sh
npx skills add nexckycort/skills
```

Install a single skill, or make it available in every project with `-g`:

```sh
npx skills add nexckycort/skills --skill ui-motion-video -g
```

Without Node.js, copy the folder of the skill into the skills folder of your agent, such as `.claude/skills/`.

## Usage

Once installed, the agent uses each skill when the task calls for it. Ask in your own words:

```
Make a 20-second vertical video of my app from this screen recording
```

## Skill structure

- `SKILL.md`: instructions for the agent
- `scripts/`: tools the agent runs (optional)
- `references/`: details the agent reads when needed (optional)
- `assets/`: templates and files for the result (optional)

[AGENTS.md](AGENTS.md) explains how to add a skill.

## License

[MIT](LICENSE)
