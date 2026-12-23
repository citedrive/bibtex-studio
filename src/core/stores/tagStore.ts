import { atom } from "nanostores";

// Main store for tags
const tagStore = atom<string[]>([]);

// Store for tags as comma-separated string
const tagStringStore = atom<string | null>(null);

// Automatically update tagStringStore whenever tagStore changes
tagStore.listen((tags) => {
  tagStringStore.set(tags.length ? tags.join(",") : null);
});

// Toggle a tag in the tagStore
function toggleTag(tag: string) {
  const currentTags = tagStore.get();
  if (currentTags.includes(tag)) {
    tagStore.set(currentTags.filter((t) => t !== tag));
  } else {
    tagStore.set([...currentTags, tag]);
  }
}

// Check if a tag is active
function isActive(tag: string): boolean {
  return tagStore.get().includes(tag);
}

// Reset all tags
function resetTags() {
  tagStore.set([]);
}

// Get the current tags as a string or null
function getTagsAsString(): string | null {
  return tagStringStore.get();
}

export { tagStore, tagStringStore, toggleTag, getTagsAsString, isActive, resetTags };
