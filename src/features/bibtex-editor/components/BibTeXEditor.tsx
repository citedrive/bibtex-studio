import { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import CodeMirror, { type ReactCodeMirrorRef } from "@uiw/react-codemirror";
import { createTheme } from "@uiw/codemirror-themes";
import { bibtex } from "@citedrive/codemirror-lang-bibtex";

import { EditorView } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import type { Extension } from "@codemirror/state";
import type { BibTeXEditorHandle, BibTeXEditorProps } from "../types";
import { useTheme } from "../../theme/hooks/useTheme";
import { useStore } from "@nanostores/react";
import { bibtexModeStore } from "../../../core/stores/bibtexModeStore";

const lightTheme = createTheme({
  theme: "light",
  settings: {
    background: "var(--clr-background-dark)",
    backgroundImage: "",
    foreground: "#4D4D4C",
    caret: "#000000ff",
    selection: "#e8e7e7ff",
    selectionMatch: "#D6D6D6",
    gutterBackground: "var(--clr-background-dark)",
    gutterForeground: "#000",
    gutterActiveForeground: "black",
    lineHighlight: "#e8e7e7ff",
  },
  styles: [
    { tag: t.className, color: "#19209eff", fontWeight: 600 },
    { tag: t.keyword, color: "#826335ff", fontWeight: 600 },
    { tag: t.labelName, color: "#194a7b", fontWeight: 800 },
    { tag: t.tagName, color: "#007a02" },
    { tag: t.variableName, color: "#1a00db" },
  ],
});

const darkTheme = createTheme({
  theme: "dark",
  settings: {
    background: "var(--clr-background-dark)",
    backgroundImage: "red",
    foreground: "#fff",
    caret: "#ffffffff",
    selection: "#181818ff",
    selectionMatch: "#181818ff",
    gutterBackground: "var(--clr-background-dark)",
    gutterForeground: "#fff",
    gutterActiveForeground: "var(--editor-entry-type)",
    lineHighlight: "#181818ff",
  },
  styles: [
    { tag: t.className, color: "var(--editor-entry-type)", fontWeight: 600 },
    { tag: t.keyword, color: "var(--editor-citation-key)" },
    { tag: t.labelName, color: "var(--editor-field)", fontWeight: 800 },
    { tag: t.lineComment, color: "var(--text-base)" },
  ],
});

const editorTheme = EditorView.theme({
  "&": {
    flex: 1,
    fontSize: "var(--14px)",
  },
  ".cm-editor": {
    flex: 1,
    minHeight: 0,
  },
  ".cm-content": {
    lineHeight: "1.8",
    whiteSpace: "pre-wrap",
    wordBreak: "break-word",
    flex: 1,
  },
  ".cm-scroller": {
    overflowX: "hidden",
  },
  ".cm-gutters": {
    paddingRight: "24px",
  },
  ".cm-tooltip": {
    fontSize: "var(--12px)",
    padding: "8px 0",
    border: "1px solid var(--clr-border)",
    borderRadius: "16px",
    backgroundColor: "var(--clr-background-dark)",
  },
  ".cm-completionMatchedText": {
    fontWeight: "bold",
  },

  ".cm-selectionBackground": {
  },
  "&.cm-focused .cm-selectionBackground, ::selection": {
  },
  ".cm-placeholder": {
    fontWeight: 600,
    fontSize: "var(--14px)",
    color: "var(--clr-text-muted)",
  },
  ".cm-activeLineGutter": {
  },
  ".cm-activeLine": {
  },
});

const BibTeXEditor = forwardRef<BibTeXEditorHandle, BibTeXEditorProps>(function BibTeXEditor({
  value,
  onChange,
  placeholder = "Enter BibTeX entry...",
  readOnly = false,
  gutters,
}, ref) {
  const { theme } = useTheme();
  const isBibLaTeX = useStore(bibtexModeStore);
  const editorRef = useRef<ReactCodeMirrorRef>(null);

  const extensions: Extension[] = useMemo(() => [
    bibtex({
      biblatex: isBibLaTeX,
      smartSuggest: true,
      snippetRecs: true,
      syntaxLinter: true,
      autoCursor: false,
      suppressComments: true,
      keywords: [
        "article",
        "book",
        "inproceedings",
        "misc",
        "phdthesis",
        "mastersthesis",
      ],
    }),
  ], [isBibLaTeX]);

  const basicSetup = useMemo(() => ({
    lineNumbers: gutters ? true : false,
    foldGutter: gutters ? true : false,
    highlightActiveLineGutter: true,
    autocompletion: true,
    bracketMatching: true,
    highlightActiveLine: true,
    highlightSelectionMatches: true,
    closeBrackets: true,
    indentOnInput: true,
    allowMultipleSelections: false,
    rectangularSelection: false,
    crosshairCursor: false,
    closeBracketsKeymap: false,
    completionKeymap: false,
    foldKeymap: false,
    lintKeymap: false,
    searchKeymap: true,
  }), [gutters]);

  useImperativeHandle(ref, () => ({
    getValue: () => editorRef.current?.view?.state.doc.toString() ?? value,
    setValue: (next: string) => {
      const view = editorRef.current?.view;
      if (view && view.state.doc.toString() !== next) {
        view.dispatch({
          changes: {
            from: 0,
            to: view.state.doc.length,
            insert: next,
          },
        });
      }
      onChange(next);
    },
  }), [onChange, value]);

  return (
    <CodeMirror
      ref={editorRef}
      value={value}
      theme={[theme === "light" ? lightTheme : darkTheme, editorTheme]}
      extensions={extensions}
      readOnly={readOnly}
      placeholder={placeholder}
      autoFocus
      basicSetup={basicSetup}
      onChange={onChange}
    />
  );
});

export default BibTeXEditor;
