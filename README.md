# fit-photo

**“600 by 600 pixels, JPEG, not more than 240 KB.”** Make a photo fit what a form asks for, without uploading it to a website you don't know.

[![The page: a photo in a square frame, with the size and the number of KB that the form asks for next to it](assets/screenshot.png)](https://waji200.github.io/fit-photo/)

**[Open fit-photo](https://waji200.github.io/fit-photo/)**

Put your photo in, say what the form wants, move it into place and save. It works on a phone too.

- **The exact size**, in pixels, or in millimetres for print.
- **As sharp as it can be under the limit.** It looks for the best quality that still fits, instead of asking you to guess a percentage.
- **At least so many KB**, for forms that also refuse a file that's too small.
- **Nothing leaves your device.** There is no server. Once the page is open you can switch off your internet and it still works.
- **No hidden data.** Photos from a phone hold the place and time they were taken. The new file doesn't.

It tells you when a photo is too small and would come out blurry. It can't tell whether your passport office will like your haircut, so check their rules on background, glasses and head size yourself.

## Adding a form

The list only names a form when its rules were read on an official page, and it links to that page. To add one, put a line in `PRESETS` in [`app.js`](app.js) with the link and what it says there.

## For developers

Plain HTML, CSS and JavaScript, no build and no dependencies. [`fit.js`](fit.js) works out the crop and looks for the quality, [`jpeg.js`](jpeg.js) writes the print size into the file and pads it when a form wants it bigger. `npm start` serves it, `npm test` tests it.

KB means two things: 1000 bytes or 1024. fit-photo stays on the safe side of both.

MIT © Wajahat Baig
