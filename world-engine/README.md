# World Engine (a copy)

This folder is this app's copy of the World Engine, which has its home in the World-Engine-Assets repository
(`engine/`), with its documentation, tests and demo. It is kept here so the app builds and deploys on its own.

- `engine.json` says which version it is, in which form (`source` or `compiled`), and lists every file with its hash.
- `node world-engine/sync.mjs check` tells whether the copy was edited since it was taken.
- `node world-engine/sync.mjs pull [engine folder]` brings it up to the engine's present state.
- `node world-engine/sync.mjs push [engine folder]` sends edits made here back to the engine (a `source` copy only).

The engine folder is looked for at `../World-Engine-Assets/engine` when none is given.
