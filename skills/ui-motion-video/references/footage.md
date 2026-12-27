# Screen recordings and photos

## Start from a screen recording

A recording of the real app gives exact type, spacing, and animations. Ask for one when the source code is not available.

- **Frames:** extract only the useful ranges as JPEG with FFmpeg at 30 fps, and draw them on a `ui` canvas of the same size. Load them with `onload` and skip `decode()`: hundreds of decoded full-size frames do not fit in memory.
- **Loops:** play short clips forward and backward so the end of the recording never shows. Skip frames where the content is still fading in.
- **Privacy:** leave out the home screen, names, faces, photos, and unflattering real figures. Redraw the status bar.
- **Missing states:** draw completed, success, or empty states on top of the real frame, copying sizes and colors from the store screenshots. Tell the user which states are recreated and which figures are samples.
- **Cutouts:** illustrations on plain white can be keyed out by brightness. Place them on the brand color, or let one leave the phone on the cover.

## Photos

Use photos with at least 2000 px on the long side. Save the author and link of each one in a credits file. Avoid visible brands, ads, and album covers. Crop 16:9 and 9:16 separately around the subject and check both.

**Granea only:** develop photos with the app's own shaders instead of imitating them with CSS filters. From the Granea project root, 5 to 20 s per 12 MP photo:

```sh
bun <skill>/scripts/granea-looks.ts photo.jpg out.jpg '{"camera":"silver","crop":"16:9"}'
```

To animate a slider, render the value in steps, such as every 4 points, and blend the two nearest images.
