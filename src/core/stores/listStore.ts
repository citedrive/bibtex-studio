import { atom } from "nanostores";

// Define the type for the store's state
interface ListState {
  listId: string;
  listName: string;
}

// Create the store with an initial state
export const listStore = atom<ListState>({
  listId: "",
  listName: "",
});

// Function to set the listId and listName
export const setListState = (id: string, name: string) => {
  listStore.set({ listId: id, listName: name });
};

// Function to reset the list state to its initial value
export const resetListState = () => {
  listStore.set({ listId: "", listName: "" });
};
