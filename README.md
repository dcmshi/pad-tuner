# Pad tuner

A web page for setting the step thresholds on an FSR dance pad that runs
[teejusb's `fsr.ino`](https://github.com/teejusb/fsr). It talks to the pad over USB from the
browser (Web Serial), so there is no server and no Python.

![The tuner connected to its simulated pad: one lane per arrow, with live readings and a threshold line](docs/screenshot.png)

**The pad owns the settings.** Connecting reads the thresholds already on the board and never
overwrites them. Changes go live straight away, and **Save to pad** stores them on the board, so
they survive unplugging and follow the pad to another computer.

## Use it

```sh
npm install
npm run dev
```

Open the address it prints in Chrome or Edge on a computer.

- **Try the simulator** works without a pad.
- **Connect pad** needs the Arduino serial monitor closed: only one program can use the port.

Drag the orange line, or type a number and press Enter, to set a threshold. A lane lights up while
its value is above the threshold.

## Boards

| Board | Saving |
|---|---|
| Teensy 4.0, Pro Micro / Leonardo | Works with stock firmware |
| RP2040 boards | Not kept: stock `fsr.ino` never calls `EEPROM.begin()` or `EEPROM.commit()`. The page warns about this |

This comes from reading the firmware (commit `7a8b194`). **The page has only been run against the
simulator so far, not a real pad.**

## Develop

```sh
npm test        # protocol, pad client and page, all against the simulator
npm run lint
npm run build   # static files in dist/
```

## License

[MIT](LICENSE)
