# CiteDrive

Offline Tauri app for local BibTeX libraries. The dashboard and project screens are based on the CiteDrive web version.

Accounts, collaboration, billing, and share links are not part of this app. References can be added from the project header with **+ Add Reference**: Manual Entry, Search Crossref (title, author, or DOI), or Import BibTeX. Crossref search needs a network connection.

## Workspace

A CiteDrive Workspace is the root folder for every project:

```text
Research/
  Thesis/
    library.bib
    citedrive.json
    snapshots/
      <state-id>/
        library.bib
        citedrive.json
```

The workspace name is the folder name. Each project is a subfolder with `library.bib`. `citedrive.json` is written only when the project has groups or snapshots. Older workspaces that still contain `workspace.json` or `project.json` are migrated on open: groups and snapshots move into `citedrive.json`, and the old JSON files are removed.

On first launch, or when the saved path is missing, the app shows a setup screen with **Create Workspace** and **Open Workspace**. The chosen path is stored in the application data directory as `workspace-pointer.json` and loaded automatically on later launches.

The desktop app watches the workspace folder and reloads when files change on disk, including project folders, `library.bib`, and `citedrive.json`. It also checks that folder again when the window comes back into focus and before it lists or writes projects. If the folder was moved, renamed, or deleted, CiteDrive returns to setup and does not recreate the old path. Open the workspace from its current folder to continue.

The dashboard shows the workspace folder path. **Open folder** opens that folder in Finder, File Explorer, or the desktop file manager. A project screen shows the project folder the same way. Settings also includes **Open workspace folder**.

## Run

This application requires pnpm 12 or newer. The desktop build also needs Rust.

```bash
pnpm install
pnpm start
```

The Vite preview is at `http://localhost:1420`. In the browser preview, project files stay in local storage.

```bash
pnpm tauri:dev
pnpm tauri:build
```

## Releases

Desktop builds for macOS, Linux, and Windows are published as GitHub Releases.

Keep the same version in `package.json`, `src-tauri/tauri.conf.json`, and `src-tauri/Cargo.toml`. Push a tag that matches that version, for example `v0.1.0-alpha.3`. The release workflow then builds:

- macOS Apple Silicon and Intel `.dmg`
- Windows `.msi` and setup `.exe`. The MSI uses the numeric WiX version in `src-tauri/tauri.conf.json`, because Windows installers cannot use a pre-release label such as `alpha.1`.
- Linux `.AppImage` and `.deb`

The workflow creates a draft release. Review the files, then publish the draft as a full GitHub release, even while the app version is still an alpha. GitHub shows that latest release on the repository homepage. After a draft is published, the preview feed workflow copies that release's `latest.json` to the `preview` tag:

`https://github.com/citedrive/citedrive/releases/download/preview/latest.json`

The desktop app compares its version with the newest GitHub release. If a newer version exists, the app shows a message, downloads the signed update, installs it, and restarts. If the GitHub releases API cannot be reached, the app falls back to the preview feed. If the in-app update does not appear or cannot be installed, download the files from the GitHub release and install them by hand.

The first build that contains the updater must still be installed by hand. Later releases can update automatically. Automatic updates use the macOS `.app` bundle, the Windows setup `.exe`, and the Linux AppImage. A `.deb` install does not replace itself. After this preview feed lands on `main`, run the **Preview feed** workflow once so the `preview` tag exists for the current alpha.

The release workflow signs updater files with `TAURI_SIGNING_PRIVATE_KEY`. Keep the matching private key at `~/.tauri/bibtex-studio.key` and store the same value as a GitHub Actions secret. If the key has a password, also set `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. The public key is in `src-tauri/tauri.conf.json`. If the private key is lost, installed copies cannot verify later updates.

Pull requests run the same desktop builds without publishing a release. Those pull request artifacts expire after 7 days. A merge to `main` does not start a desktop build.

This alpha is not signed with an Apple Developer ID or a Windows code-signing certificate. macOS uses an ad-hoc signature. If Gatekeeper blocks the app, allow it in Privacy & Security. Windows SmartScreen may warn until a signing certificate is added.

## JabRef

Open **Settings → JabRef bridge**, choose a port, and start the local server. The default port is `23120`. The server listens only on `127.0.0.1`.

In JabRef, enable CiteDrive under Preferences → External storages and set both **Server address** and **Web address** to `http://127.0.0.1:23120/`, or to the port you started. JabRef still runs its local OAuth callback, so its HTTP server must be on. The first push opens a short local approval redirect, then CiteDrive stages the upload.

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

GitHub can be connected with the GitHub CLI login, a pasted token, or a GitHub App device login when `CITEDRIVE_GITHUB_CLIENT_ID` is set. The previous name `BIBTEX_STUDIO_GITHUB_CLIENT_ID` still works. Tokens stay in the application data directory, not in the project folder. Overleaf’s **From External URL** command cannot fetch `127.0.0.1`, because Overleaf’s servers cannot reach this computer.

## Design

This app keeps the CiteDrive UI from the web version. That is a legacy interface: local styles in `src/styles/`, local components, and `data-theme` on the document root. It does not import `@citedrive/storybook`, and it is not registered in the design system as `Views/bibtex-studio/*`. Other applications still follow the Storybook catalog.

## Authors

CiteDrive is by CiteDrive INC, Gareth Bilaney, Derek Edwards, and Wolf Kirchhof.

## License

CiteDrive is licensed under the GNU Affero General Public License v3.0 only (`AGPL-3.0-only`). See `LICENSE`.

Copyright (c) 2026 CiteDrive INC, Gareth Bilaney, Derek Edwards, and Wolf Kirchhof.

## Tickets

Tickets for this application, when there are any, belong in `work/`.
