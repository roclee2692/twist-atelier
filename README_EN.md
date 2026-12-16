# Twist Atelier

**[简体中文](README.md) · [English](README_EN.md) · [Deutsch](README_DE.md)**

A no-build 3D browser workbench for 12-, 24-, 36- and 48-segment twist puzzles. Edit joints, play fold sequences and save named shapes.

## Run locally

From the repository root with Python 3:

```bash
python3 -m http.server 5198 --bind 127.0.0.1
```

Open <http://127.0.0.1:5198> in a WebGL-capable browser. Three.js and fonts load from CDNs; offline availability is not guaranteed.

## One-minute demo

Start with a straight 24-segment shape, choose Lightning (闪电) in Presets, wait for playback to finish, then export or save the shape. A motion can collide even when its endpoint is valid. If the app cannot find a step-by-step path, it may reconstruct a valid pose directly. That is not a playable sequence or proof that a physical puzzle can reach the pose.

## Import and save

JSON carries one shape’s angles, colors and optional model placement. It is not a workspace backup. Named saves belong to the current browser and site address; export shapes individually before switching browser, hostname or port. Import while idle, wait for playback, check shape, placement and color, then save explicitly. If default placement was omitted from the file, the destination may keep its current placement. An import notification does not confirm that the changes were saved.

## Presets and license

Some classic sequences come from [Thomas Wolter’s gallery](https://thomas-wolter.de/index_en.html). Attribution is preserved; redistribution rights for third-party material are unconfirmed. See [Third-party notices](THIRD_PARTY_NOTICES.md). Original code is [MIT-licensed](LICENSE); these third-party sequences are not covered.
