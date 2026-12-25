# Pad tuner

Vite + React + TypeScript page that tunes an FSR dance pad over Web Serial. See `README.md`.

- `src/pad/protocol.ts`: the `v` / `t` / `s` / `<sensor> <value>` text protocol. Pure functions.
- `src/pad/padClient.ts`: one request at a time, each checked against the board's reply.
- `src/pad/webSerial.ts`, `src/pad/simulator.ts`: the two `Transport`s.
- `src/usePad.ts`: page state. `src/App.tsx`, `src/Lane.tsx`: the view.

Rules:
- The board is the source of truth. Never write thresholds on connect, and don't keep a copy in the
  browser that could overwrite them.
- Never send `o`. It re-zeroes readings, isn't saved, and makes thresholds wrong after a replug.
- The `s` reply lists the thresholds in memory, not what was read back from storage. It can't prove
  that a save was kept.
- Keep the simulator's behaviour in line with `fsr.ino`; the tests rely on it.
