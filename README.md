# Skills

Each folder contains a skill, its instructions, scripts, and supporting assets.

## [ui-motion-video](ui-motion-video/SKILL.md)

Create animated product demos with TypeScript, Bun, Three.js, and FFmpeg: launch films with a 3D phone, laptop, or browser window, short interface teasers, and cover images. The example uses photos and fonts from Granea. If both repositories share a parent directory, run the example from the Granea root and set `skill=../skills/ui-motion-video` in the setup commands.

### Quick start

On Linux or macOS, with nothing else installed:

```sh
sh ui-motion-video/scripts/setup.sh web my-video   # or: app
cd my-video
./motion render-device wide video.mp4
```

Windows is not supported.

## Development

Run `bun install` and `bun run check` to type-check the skills.

## License

[MIT](LICENSE)
