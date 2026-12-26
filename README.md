# BibTeX Studio

Offline Tauri app for local BibTeX libraries. The dashboard and project screens follow CiteDrive BibTeX Studio in `citedrive/citedrive-monorepo` at commit `ccafcea03107aae3b0c9dd6fc3d5870d69f59863` (`app/src/views/Dashboard.tsx`, `app/src/views/App.tsx`).

Accounts, collaboration, billing, and share links are not part of this app. References can be added from the project header with **+ Add Reference**: Manual Entry, Search Crossref (title, author, or DOI), or Import BibTeX. Crossref search needs a network connection.

## Workspace

A CiteDrive Workspace is the root folder for every project:

```text
Research/
  workspace.json
  Thesis/
    project.json
    library.bib
    snapshots/
      <state-id>/
        project.json
        library.bib
```

`workspace.json` stores the workspace id, name, and creation time. Each project folder still holds `project.json`, `library.bib`, and `snapshots/`.

On first launch, or when the saved path is missing or invalid, the app shows a setup screen with **Create Workspace** and **Open Workspace**. The chosen path is stored in the application data directory as `workspace-pointer.json` and loaded automatically on later launches.

## Run

This application requires pnpm 12 or newer. The desktop build also needs Rust.

```bash
cd apps/bibtex-studio
pnpm install
pnpm start
```

The Vite preview is at `http://localhost:1420`. In the browser preview, project files stay in local storage.

```bash
pnpm tauri:dev
pnpm tauri:build
```

## JabRef

Open **Settings → JabRef bridge**, choose a port, and start the local server. The default port is `23120`. The server listens only on `127.0.0.1`.

In JabRef, enable CiteDrive under Preferences → External storages and set both **Server address** and **Web address** to `http://127.0.0.1:23120/`, or to the port you started. JabRef still runs its local OAuth callback, so its HTTP server must be on. The first push opens a short local approval redirect, then BibTeX Studio stages the upload.

Use **Import from JabRef** to choose a project and entries. Use **Import into JabRef** to send selected references to JabRef’s HTTP server, default port `23119`. In the desktop app those two commands live under **Integrations → JabRef**. On macOS that menu is in the system menu bar. On Windows and Linux it is the menu bar in the app window. The browser preview keeps the same commands in Settings.

## RStudio / Positron

Open **Integrations → RStudio / Positron**, choose a project, and copy the `library.bib` path or the YAML line. On Windows the displayed file path uses backslashes. The YAML value always uses forward slashes, which R Markdown and Quarto accept on Windows and macOS. Paste that line into the document header, then cite with `[@citationKey]`. The browser preview cannot show a real filesystem path.

## Overleaf

Open **Integrations → Overleaf**, choose a project, and pick a method.

- **Download and upload** works with every Overleaf plan. Download `library.bib`, upload it in Overleaf, and upload it again after the library changes.
- **GitHub raw URL** works with free Overleaf if the repository is public. Connect GitHub, choose or create a repository, and push. In Overleaf use **From External URL** with the raw URL, then **Refresh** after later pushes.
- **Overleaf Git** is a premium Overleaf feature. Paste the project Git URL and a Git token, then push `library.bib` into the Overleaf project.
- **GitHub Sync** is a premium Overleaf feature. Push to the linked GitHub repository, then pull in Overleaf.
- **Tunnel** serves the bibliography on a public URL while this computer stays on. If `cloudflared` is installed, the app can start a temporary Cloudflare URL. The JabRef server is not exposed.

GitHub can be connected with the GitHub CLI login, a pasted token, or a GitHub App device login when `BIBTEX_STUDIO_GITHUB_CLIENT_ID` is set. Tokens stay in the application data directory, not in `project.json`. Overleaf’s **From External URL** command cannot fetch `127.0.0.1`, because Overleaf’s servers cannot reach this computer.

## Design

This app keeps the CiteDrive BibTeX Studio UI from `citedrive/citedrive-monorepo`. That is a legacy interface: local styles in `src/styles/`, local components, and `data-theme` on the document root. It does not import `@citedrive/storybook`, and it is not registered in the design system as `Views/bibtex-studio/*`. Other applications still follow the Storybook catalog.

## Tickets

Tickets for this application, when there are any, belong in `apps/bibtex-studio/work/`.
