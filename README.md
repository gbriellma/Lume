<p align="center">
  <img src="public/lume.svg" width="64" alt="">
</p>
<h1 align="center">Lume</h1>
<p align="center">
  A local LaTeX editor with visual writing, a synchronized PDF preview and optional AI review.
</p>
<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#workspace-tour">Workspace tour</a> ·
  <a href="docs/guide.pt-BR.md">Guia em português</a> ·
  <a href="LICENSE">MIT license</a>
</p>

![LaTeX source and the compiled first page of Wave Atlas side by side](docs/screenshots/workspace.png)

Lume runs on your computer. Each project is a folder you can open in another editor, back up or put under version control. Write in English or Portuguese, switch between source and visual editing, and follow the same passage into the compiled PDF with SyncTeX.

## Quick start

Install **Node.js 22.12 or later** with npm. For PDF builds, install a TeX distribution such as TeX Live and make sure `latexmk`, `pdflatex` and `synctex` are on your PATH.

### Run the prebuilt app

Open a successful [main branch build](https://github.com/gbriellma/Lume/actions/workflows/checks.yml?query=branch%3Amain) while signed in to GitHub. Download **Lume-runtime** under **Artifacts**, unzip it and run these commands in the folder containing `package.json`.

```sh
npm ci
npm start
```

This package includes the compiled interface, local server and templates. The test suite, source editor components, screenshots and build tools stay in the development repository.

### Build from source

```sh
git clone https://github.com/gbriellma/Lume.git
cd Lume
npm ci
npm run build
npm start
```

Open [127.0.0.1:4377](http://127.0.0.1:4377/) and try the included **Análise espectral** project. Press **Ctrl + Enter** to compile. By default, opening a different file with its own `\documentclass` changes the build target. Use the arrow beside **Compile** to pin a root file.

After the initial build, run `npm start` to reopen Lume. Press **Ctrl + C** in the terminal to stop the server.

## Workspace tour

The screenshots show **Wave Atlas**, a fictional paper created for this tour. The authors, references and data are illustrative. The wave patterns come from a numerical simulation.

| Write visually | Prepare figures |
| --- | --- |
| [![Visual editor with a title, abstract, section and figure](docs/screenshots/visual.png)](docs/screenshots/visual.png) | [![Image editor with crop, contrast and RGB histogram controls](docs/screenshots/figures.png)](docs/screenshots/figures.png) |
| Edit headings, paragraphs and captions alongside the PDF. Switch to source for custom commands and complex environments. | Inspect color channels, trim margins and save an edited copy while keeping the original image. |

### Review a proposed change

Select a passage, choose which files to share and inspect the proposed edit. You can test the change in a PDF before accepting or rejecting it. The response below was simulated to demonstrate the review controls.

![An AI suggestion to clarify that the experiment used simulated sources, with a highlighted insertion and review buttons](docs/screenshots/assistant.png)

AI is optional. Connect a local model through Ollama, use a configured Codex CLI session or supply your own provider key. Check the context preview before sending text to an external service. For a separate AI client, **Settings → MCP** provides a read-only configuration for the current project.

### Work across displays

Keep the PDF on a second monitor and the source on your main screen. Detach the visual editor, assistant, library or build log as needed. Save the layout to reopen it later. Keep the main window open and allow pop-ups for the local address.

<p align="center">
  <img src="docs/screenshots/displays.png" width="560" alt="Writing desk layout with three detached panels and controls for window placement">
</p>

## Project files and privacy

- Lume creates a local `projects/` directory on first launch. Set `LUME_PROJECTS` to use another dedicated folder. Keep private work out of `templates/`, which ships with the repository.
- The server is designed for one user on the loopback interface. Anyone who can reach it can read and change project files. Keep it off public networks and compile only trusted sources.
- See the [Portuguese guide](docs/guide.pt-BR.md) for shortcuts, project history, optional Docker builds and AI configuration. Review the [security notes](SECURITY.md) before sharing files.

## Development

The frontend uses React, TypeScript, CodeMirror, ProseMirror and PDF.js. A local Node.js server manages project files and runs the TeX toolchain.

```sh
npm test
npm run build
npm run check:public
```

In a fresh clone, use `.git/info/exclude` to keep local projects, settings and build outputs out of Git. Stage only the files you intend to publish. The publication check scans files in the Git index. Review the staged diff as well, especially when adding examples or screenshots.

## License

[MIT](LICENSE) © 2026 Gabriel Lima. Dependencies retain their own licenses.
