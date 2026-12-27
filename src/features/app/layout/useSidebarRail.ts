import { useEffect, useState } from "react";

const RAIL_QUERY = "(max-width: 800px)";

export function useSidebarRail() {
  const [narrow, setNarrow] = useState(
    () => typeof window !== "undefined" && window.matchMedia(RAIL_QUERY).matches,
  );
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(RAIL_QUERY);
    const onChange = () => {
      setNarrow(media.matches);
      if (!media.matches) setOpen(false);
    };
    onChange();
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  return {
    narrow,
    open,
    setOpen,
    collapsed: narrow && !open,
  };
}
