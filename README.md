# BibTeX Studio

Offline Tauri app for local BibTeX libraries. The dashboard and project screens follow CiteDrive BibTeX Studio in `citedrive/citedrive-monorepo` at commit `ccafcea03107aae3b0c9dd6fc3d5870d69f59863` (`app/src/views/Dashboard.tsx`, `app/src/views/App.tsx`).

Accounts, collaboration, billing, and share links are not part of this app. References can be added from the project toolbar with **+ Add Reference**: Manual Entry, Search Crossref (title, author, or DOI), or Import BibTeX. Crossref search needs a network connection.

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

## Design

The app imports `@citedrive/storybook` and calls `applyTheme`. Screen stories live in the design system as `Views/bibtex-studio/workspace`, `Views/bibtex-studio/dashboard` and `Views/bibtex-studio/project`.

## Tickets

Tickets for this application, when there are any, belong in `apps/bibtex-studio/work/`.
