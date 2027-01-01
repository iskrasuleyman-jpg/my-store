Speech recognition in this folder is TinyASR by dkaraush (Telegram), GNU GPL v3 or later.
Source: https://github.com/dkaraush/tinyasr  commit 8bdecc4d2bdd3eb53f3c7961372f8b102ea86dd0
Unchanged from that commit: tinyasr.wasm, tinyasr-relaxed.wasm (web/),
en-ru-uk.bin = models/en-ru-uk.tzf.gz, vad.bin = models/silero_vad.onnx.gz (Silero VAD, MIT), par.bin = models/tinypar.tpar.gz.
worker.js is shortened from web/index.html (29 Dec 2026: one thread, no language detection) under the same licence.
Models were trained mainly on YODAS v3 (ESPnet, CC BY 3.0).
