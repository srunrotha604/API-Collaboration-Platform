import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";

interface CommandContextValue {
  activeCollectionId: string | null;
  activeCollectionName: string | null;
  setActiveCollection: (id: string | null, name: string | null) => void;
  pendingCreateCollection: boolean;
  requestCreateCollection: () => void;
  clearPendingCreateCollection: () => void;
}

const CommandContext = createContext<CommandContextValue | undefined>(undefined);

export function CommandProvider({ children }: { children: ReactNode }) {
  const [activeCollection, setActiveCollectionState] = useState<{
    id: string | null;
    name: string | null;
  }>({ id: null, name: null });

  const [pendingCreateCollection, setPendingCreateCollection] = useState(false);

  const setActiveCollection = useCallback(
    (id: string | null, name: string | null) => {
      setActiveCollectionState({ id, name });
    },
    [],
  );

  const requestCreateCollection = useCallback(() => {
    setPendingCreateCollection(true);
  }, []);

  const clearPendingCreateCollection = useCallback(() => {
    setPendingCreateCollection(false);
  }, []);

  return (
    <CommandContext.Provider
      value={{
        activeCollectionId: activeCollection.id,
        activeCollectionName: activeCollection.name,
        setActiveCollection,
        pendingCreateCollection,
        requestCreateCollection,
        clearPendingCreateCollection,
      }}
    >
      {children}
    </CommandContext.Provider>
  );
}

export function useCommandContext() {
  const ctx = useContext(CommandContext);
  if (!ctx) throw new Error("useCommandContext must be used inside CommandProvider");
  return ctx;
}
