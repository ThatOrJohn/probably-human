# Working on Probably Human

The plan lives in `README.md`. Read it before changing anything. It is also the public face of the build-a-thon entry, so keep notes for agents here, not there.

- Build the playable experience in this repository. Start with milestone 1 of the build order, then replace the simulated events with real Inngest runs before expanding the artwork.
- Preserve the plan when scaffolding. Add verified setup commands, environment variables, test instructions and links to the implementation to the README as you go. Mark anything unverified as such.
- Use npm and commit the lockfile. Keep a local fixture mode that runs with no paid services or credentials.
- Never present simulated weather or simulated runs as live. Label fallbacks honestly.
- Each of the twelve primitives needs a source link and reproducible evidence before it counts as done. A mock does not prove a primitive.

## Office art

- The cutaway is drawn by `app/office/scene.ts`, a pure function of the case state. Keep it pure: no clock, no `Math.random`, motion only from `frame` and `t`.
- Check every phase before shipping art changes. The sibling folder `../probably-human-art` (an Anidoodle project, not in git) has a `dhvGame` film that renders this file's `scene()` once per phase: `node tools/still.mjs dhvGame --frames 0,1,2,3,4,5,6,7,8,9,10,11,12 --out out/game/`.
- `app/office/vendor/` is Apache-2.0 code from Anidoodle. Keep LICENSE and NOTICE, and mark any file you change in its header.
