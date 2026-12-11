import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

export function useSignedUrl(bucket: string, path: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setUrl(null);
    if (!path) return () => { cancelled = true; };

    supabase.storage.from(bucket).createSignedUrl(path, 3600)
      .then(({ data, error }) => {
        if (!cancelled) setUrl(error ? null : data?.signedUrl ?? null);
      })
      .catch(() => {
        if (!cancelled) setUrl(null);
      });

    return () => { cancelled = true; };
  }, [bucket, path]);

  return url;
}
