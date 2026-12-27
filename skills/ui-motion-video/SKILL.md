---
name: ui-motion-video
description: Create or review animated demos of mobile apps, websites, and SaaS products, plus teasers, stories, and reels, with a 3D phone, laptop, or browser window, an accurate replica of the interface, motion blur, music synced to the cuts, deterministic MP4 rendering, and a matching cover image. Use this skill to show how user interactions change the result on screen.
license: MIT
compatibility: Linux or macOS. The setup script downloads Bun, FFmpeg, and Chromium when they are missing.
metadata:
  author: nexckycort
  version: '1.5.0'
---

# Animated product videos

Pick one approach and read only its reference:

| Approach | Use it for | Read |
| --- | --- | --- |
| **3D device film** (default) | Launches and product demos: a modeled phone, laptop, or browser window with motion blur, full-bleed photos, and large type | [references/device-film.md](references/device-film.md), then [references/api.md](references/api.md) before writing `scene.ts` |
| **Projected interface** | Short unbranded teasers and close-ups of one control: an HTML interface fills the frame in perspective | [references/projected.md](references/projected.md) |
| **Cover image** | A still where the subject steps out of the 3D device | [references/cover.md](references/cover.md). A new production also needs step 1 of device-film.md |

Read these only when the task calls for them:

- [references/footage.md](references/footage.md): the source is a screen recording, or the video shows photos.
- [references/sound.md](references/sound.md): the video has music or sound effects.

## Always

- **Setup:** `scripts/setup.sh` installs whatever is missing among Bun, FFmpeg, and Chromium, and `scripts/run.sh NAME` runs a script with them. Ask the user before running the setup: the first time it downloads about 600 MB.
- **Reference video:** when the user shares one, extract two frames per second into contact sheets and list its cuts. Write down the shot list, tempo, and what makes each shot work, then plan at least one moment that the reference does not have. Never copy its photos, copy, or brand.
- **Accuracy:** take sizes, colors, icons, and strings from current product code and screenshots. Verify that the product supports each interaction shown.
- **Rights and privacy:** use authorized photos and music, and keep personal data out of the frame. Device models are generic: never add the logo or distinctive parts of a real brand.
- **Calm picture:** avoid flashes, rapid color changes, repeated zoom pulses, and sudden changes in full-frame brightness.

## Review and deliver

`render-device` and `sound` review the file they write. For any other final file run `review VIDEO [hit times in seconds…]` (`./motion review wide.mp4 1.2 3.4` in a device film). It rewrites `NAME.contact.jpg` (20 frames) beside `NAME.mp4` and ends with a list of warnings. Open the sheet at phone size and check cuts, readability, clipped labels, missing assets, and platform safe areas. Fix and render again.

- **Flashes:** more than three per second over a quarter of any window a third of the frame wide and high (WCAG 2.3.1), with saturated red counted apart. The warning gives the time and area. Lower the contrast or hold the light longer. Cuts in a fast montage are not always flashes, but keep full-frame changes under about three per second. Isolated one-frame brightness jumps are reported too.
- **Sound level:** outside -14 ± 1 LUFS, a true peak above -1 dBTP, a silent track, or audio and picture lengths more than 0.1 s apart.
- **Sync:** pass the times of shutters, ticks, and other effects. It finds the strongest sound and picture change within 0.15 s of each and warns when they are more than 60 ms apart, accurate to about one frame. Loud music or a moving camera can hide a hit, so check rows marked `-` by ear. Without times it lists the cuts and their nearest sound for information only.
- **Limits:** fine patterns and pattern reversals escape the flash check, so also watch transitions in motion. A clean report does not certify a video as safe for photosensitive viewers.

Deliver the video, say which states, filters, captures, and figures are simulated or samples, and keep the editable sources and previous versions. Publishing requires the user's authorization.
