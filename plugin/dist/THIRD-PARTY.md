# What is packed with Videoscript

Videoscript itself is under the MIT licence. These parts of the bundle are the work of others.

## Mediabunny 1.66.8

In `editor/assets/`. Under the Mozilla Public License 2.0, unmodified. Its source code is at
<https://github.com/Vanilagy/mediabunny> and in the npm package `mediabunny@1.66.8`; the licence is at
<https://mozilla.org/MPL/2.0/>.

## ws 8.23.4

In `vs.mjs`. Under the MIT licence:

> Copyright (c) 2011 Einar Otto Stangvik <einaros@gmail.com>
> Copyright (c) 2013 Arnout Kazemier and contributors
> Copyright (c) 2016 Luigi Pinca and contributors
>
> Permission is hereby granted, free of charge, to any person obtaining a copy of
> this software and associated documentation files (the "Software"), to deal in
> the Software without restriction, including without limitation the rights to
> use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
> the Software, and to permit persons to whom the Software is furnished to do so,
> subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
> FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
> COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
> IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
> CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## Fonts

Inter, Anton, Instrument Serif and JetBrains Mono in `fonts/`, and Instrument Sans and JetBrains Mono in
`editor/assets/`, are under the SIL Open Font License 1.1. The licence of each is beside it, in a file named after the
family.

## Not packed, installed by the setup script

FFmpeg and ffprobe (through the npm packages `ffmpeg-static` and `ffprobe-static`) and `playwright-core` are downloaded
into the plugin's data directory, under their own licences, when the setup script is run. The FFmpeg build is under the
GPL.
