# BibTeX Editor Feature

A refactored, modular, and DRY BibTeX editor component for the CiteDrive application.

## 🚀 Features

- **Modular Architecture**: Clean separation of concerns with reusable components
- **Type Safety**: Full TypeScript support with comprehensive type definitions
- **Custom Hook**: Reusable logic with `useBibTeXEditor` hook
- **CSS Modules**: Maintainable styling with CSS modules
- **Responsive Design**: Works on both desktop and mobile devices
- **Fullscreen Support**: Toggle between sidebar and fullscreen modes
- **Real-time Validation**: BibTeX syntax validation and formatting
- **Command Buttons**: Quick actions for formatting, escaping, and key generation

## 📁 Structure

```
src/features/bibtex-editor/
├── components/           # React components
│   ├── BibTeXEditor.tsx        # Core CodeMirror editor
│   ├── BibTeXHeader.tsx        # Header with title and controls
│   ├── BibTeXToolbar.tsx       # Toolbar with commands and save
│   ├── BibTeXCommandButtons.tsx # Action buttons for BibTeX processing
│   └── BibtexEntryEditor.tsx   # Main container component
├── hooks/               # Custom hooks
│   └── useBibTeXEditor.ts      # Editor state and logic
├── utils/               # Utility functions
│   ├── bibtexProcessing.ts     # BibTeX processing utilities
│   ├── jsonToBibtex.ts        # JSON to BibTeX conversion
│   └── index.ts               # Utility exports
├── types.ts             # TypeScript type definitions
├── bibtex-editor.module.css   # Styling
├── index.ts             # Feature exports
└── README.md            # This file
```

## 🧩 Components

### BibTeXEditor
The core CodeMirror editor with BibTeX language support.

```tsx
<BibTeXEditor
  value={bibtexString}
  onChange={setBibtexString}
  placeholder="Enter BibTeX entry..."
  readOnly={false}
/>
```

### BibTeXHeader
Header component with title, fullscreen toggle, and close button.

```tsx
<BibTeXHeader
  title="Edit Entry"
  onClose={handleClose}
  onFullscreenToggle={handleFullscreenToggle}
  isFullscreen={false}
/>
```

### BibTeXToolbar
Toolbar combining command buttons and save functionality.

```tsx
<BibTeXToolbar
  value={bibtexString}
  setValue={setBibtexString}
  onSave={handleSave}
  isSaving={false}
/>
```

### BibTeXCommandButtons
Action buttons for BibTeX processing operations.

```tsx
<BibTeXCommandButtons
  value={bibtexString}
  setValue={setBibtexString}
/>
```

### BibtexEntryEditor
Main container component that orchestrates all sub-components.

```tsx
<BibtexEntryEditor
  editorOpen={true}
  setEditorOpen={setEditorOpen}
  id="reference-id"
/>
```

## 🪝 Hooks

### useBibTeXEditor
Custom hook managing editor state and operations.

```tsx
const {
  editorValue,
  isFullscreen,
  isSaving,
  fetching,
  error,
  setEditorValue,
  handleSave,
  toggleFullscreen,
  resetEditor,
} = useBibTeXEditor(id);
```

## 🛠️ Utilities

### BibTeX Processing
- `formatBibTeX()` - Format and tidy BibTeX
- `escapeBibTeX()` - Escape special characters
- `generateKeys()` - Generate new citation keys
- `validateBibTeX()` - Validate BibTeX syntax

### Data Conversion
- `jsonToBibtex()` - Convert JSON data to BibTeX format

## 🎨 Styling

The feature uses CSS modules for maintainable styling:

- **Responsive design** with mobile-first approach
- **CSS custom properties** for theming
- **Modular classes** for component-specific styles
- **Global overrides** for CodeMirror customization

## 📱 Responsive Design

- **Desktop**: Sidebar mode (50% width) with fullscreen toggle
- **Mobile**: Full-width sidebar with optimized touch controls
- **Fullscreen**: Modal overlay for focused editing

## 🔧 Configuration

### CodeMirror Setup
```tsx
const basicSetup = {
  autocompletion: true,
  lineNumbers: true,
  foldGutter: true,
  bracketMatching: true,
  // ... more options
};
```

### BibTeX Extensions
```tsx
const extensions = [
  bibtex({
    biblatex: false,
    smartSuggest: true,
    snippetRecs: true,
    syntaxLinter: true,
    keywords: ["article", "book", "inproceedings"],
  }),
];
```

## 🚀 Usage Examples

### Basic Implementation
```tsx
import { BibtexEntryEditor } from '@/features/bibtex-editor';

function MyComponent() {
  const [editorOpen, setEditorOpen] = useState(false);
  
  return (
    <BibtexEntryEditor
      editorOpen={editorOpen}
      setEditorOpen={setEditorOpen}
      id="reference-123"
    />
  );
}
```

### Custom Editor
```tsx
import { BibTeXEditor, useBibTeXEditor } from '@/features/bibtex-editor';

function CustomEditor() {
  const { editorValue, setEditorValue } = useBibTeXEditor(id);
  
  return (
    <BibTeXEditor
      value={editorValue}
      onChange={setEditorValue}
      placeholder="Custom placeholder..."
    />
  );
}
```

## 🔄 Migration from Old Implementation

The old `UpdateEntry.tsx` component has been refactored into:

1. **BibtexEntryEditor** - Main container (replaces UpdateEntry)
2. **BibTeXEditor** - CodeMirror wrapper (replaces inline CodeMirror)
3. **BibTeXHeader** - Header controls (replaces inline header)
4. **BibTeXToolbar** - Action buttons (replaces inline buttons)
5. **useBibTeXEditor** - State management (replaces inline state)

## 🧪 Testing

Each component is designed to be easily testable:

- **Props-based**: All dependencies passed as props
- **Hook separation**: Logic separated into custom hooks
- **Pure functions**: Utility functions are pure and testable
- **Type safety**: TypeScript ensures correct usage

## 🔮 Future Enhancements

- **Undo/Redo**: Add undo/redo functionality
- **Auto-save**: Implement auto-save with debouncing
- **Collaboration**: Real-time collaborative editing
- **Templates**: Pre-built BibTeX templates
- **Import/Export**: Support for various formats
- **Keyboard Shortcuts**: Custom keyboard shortcuts
- **Themes**: Multiple editor themes
- **Plugins**: Extensible plugin system

## 📚 Dependencies

- **@uiw/react-codemirror** - Code editor
- **@citedrive/codemirror-lang-bibtex** - BibTeX language support
- **bibtex-tidy** - BibTeX processing
- **framer-motion** - Animations
- **local store** - project and reference data

## 🤝 Contributing

When adding new features:

1. **Follow the modular pattern** - Create separate components for new functionality
2. **Use TypeScript** - Define proper types for all props and state
3. **Add CSS modules** - Use the existing CSS module for styling
4. **Create hooks** - Extract logic into custom hooks when appropriate
5. **Update types** - Add new types to the types.ts file
6. **Document** - Update this README with new features 