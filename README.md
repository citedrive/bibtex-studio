# BibTeX Studio

Offline Tauri app for local BibTeX libraries. The dashboard and project screens follow CiteDrive BibTeX Studio in `citedrive/citedrive-monorepo` at commit `ccafcea03107aae3b0c9dd6fc3d5870d69f59863` (`app/src/views/Dashboard.tsx`, `app/src/views/App.tsx`).

Accounts, collaboration, billing, share links, and online search are not part of this app.

## Project folder

A project is a folder:

```text
My project/
  project.json
  library.bib
  snapshots/
    <state-id>/
      project.json
      library.bib
```

`project.json` stores the project id, name, lists, reference ids, and saved states. `library.bib` stores the current BibTeX entries. Saving a state copies both files into `snapshots/`.

The app keeps a local index of opened project folders in its application data directory.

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

## Design

The app imports `@citedrive/storybook` and calls `applyTheme`. Screen stories live in the design system as `Views/bibtex-studio/dashboard` and `Views/bibtex-studio/project`.

## Tickets

Tickets for this application, when there are any, belong in `apps/bibtex-studio/work/`.
