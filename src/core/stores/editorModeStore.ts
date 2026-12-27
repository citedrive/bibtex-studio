import { atom } from "nanostores";

export type EditorMode = 'text' | 'form';

export const editorModeStore = atom<EditorMode>('text');

export const setEditorMode = (mode: EditorMode) => {
  editorModeStore.set(mode);
};

