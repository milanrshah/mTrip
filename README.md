# Trip

A simple trip guide that installs to your phone's home screen.

## Use
Open the link on your iPhone, tap Share → **Add to Home Screen**, and enter the passphrase from the group chat.

## Update
- Trip content: `trips/<trip>.json`
- Private details (hotel, dates, bookings): edit `trips/<trip>.private.json` (never committed), then run
  `node tools/encrypt.mjs <trip> "<passphrase>"` and commit the `.private.enc.json` file.
- After changing app files, bump `CACHE` in `sw.js`.

## Preview
`python3 -m http.server`, then open http://localhost:8000
