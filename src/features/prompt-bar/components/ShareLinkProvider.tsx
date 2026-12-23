import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { loadProject } from "../../../core/local/store";

interface ShareLinkProviderProps {
  children: (shareLink: string | null, loading: boolean, error: Error | null) => React.ReactNode;
}

export default function ShareLinkProvider({ children }: ShareLinkProviderProps) {
  const { uuid } = useParams();
  const [shareLink, setShareLink] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!uuid) return;
    setLoading(true);
    void loadProject(uuid)
      .then((project) => {
        setShareLink(project.bibtex);
        setError(null);
      })
      .catch((caught) => {
        setError(caught instanceof Error ? caught : new Error(String(caught)));
      })
      .finally(() => setLoading(false));
  }, [uuid]);

  return <>{children(shareLink, loading, error)}</>;
}
