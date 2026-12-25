# SignSense

**Live app:** https://signsense-rust.vercel.app

SignSense is a local study page for a PDF handout, geography flashcards, and a captioned lecture. Buttons and keyboard controls work without a camera. Optional hand tracking runs in a local worker; it requires explicit camera permission and uses video only. Camera frames are not recorded or stored.

## Run locally

```sh
npm ci
npm run prepare:vision
npm run dev
```

Open the Vite URL shown in the terminal. Use PDF, Cards, and Lecture to switch workspaces. Keyboard shortcuts are Down/Up to move, F to flip or play/pause, and H to highlight. Local PDFs and videos can be opened through the file controls. The Access dialog contains reading preferences and single-switch controls. The switch flow uses a held Space press to select the currently announced option; Escape pauses it.

The Start camera button requests permission only after it is pressed. Stop, hiding the tab, or closing the page stops the camera tracks. If permission is denied, buttons and keyboard controls remain available. The camera preview uses local MediaPipe Tasks Vision assets and requests no remote inference service.

## Local collection and evaluation

Choose Collect trials to explicitly record one normalized 63-feature sample after a short countdown. Rows remain in memory until Download CSV; Clear and Close discard them. The CSV contains anonymous session/trial numbers, a label, and features, without images, timestamps, names, or device IDs. Follow [the collection guide](docs/collection.md) for five sessions of 75 trials.

Install the pinned Python tools in `training/requirements.txt`, place collected CSVs under `data/`, and run `training/compare.ipynb` from the `training/` directory. It reserves session 5 for final evaluation and writes model/parity JSON only after the real data meet the validation requirements. The current checkout has no collected samples, so no classifier weights are included and live gesture actions stay disabled. See [the training status](training/report.md) and [the benchmark protocol](docs/benchmark.md).

## Camera-free demo

Start demo runs a scripted walkthrough in an isolated sample workspace. It uses synthetic landmarks and labels, requests no camera, and shows a persistent Stop preview control. The original study workspace is restored when the preview ends.

For a reproducible accessibility walkthrough, see the [timed demo](docs/presentation/demo.md), [feedback protocol](docs/presentation/feedback.md), and [evidence and limitations](docs/presentation/evidence.md).

For the graph exploration walkthrough, keyboard controls, and evidence limits, see the [graph demo guide](docs/presentation/graph-guide.md).

## Tests and static artifact

```sh
npm test
npm run build
npx playwright test
```

The manual GitHub Pages workflow checks tests/build/browser privacy and uploads only `dist/`. It does not deploy or publish the site. A real-data model, reference-laptop performance, and cross-user accuracy require collected trials and measurement before live commands can be enabled.

## Sound alert status

The sound feature runs a genuine local YAMNet model in a worker and includes an offline app cache. Browser model outputs were checked against original TensorFlow fixtures, and capture wiring was tested with oscillator streams. These checks do not establish recognition quality with real microphones. This checkout has no consented audio evaluation dataset, so no recognition accuracy, false-alert rate, latency, or real-world device performance claim is available. Non-alarm live trials require explicit development opt-in and remain unvalidated; alarm-like events are simulation-only. See the [sound demonstration notes](docs/presentation/sound-demo.md) and [evaluation limits](docs/presentation/sound-evidence.md).
