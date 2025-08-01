import React, { useEffect, useState } from 'react';

/**
 * A hook that returns a value that is only available on the client.
 * This can be used to avoid hydration errors when using server-side rendering.
 * @param serverValue The value to use on the server.
 * @param clientValue The value to use on the client.
 * @returns The client value once mounted, otherwise the server value.
 */
export function useClientOnlyValue<T, U>(serverValue: T, clientValue: U): T | U {
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  return isClient ? clientValue : serverValue;
}
