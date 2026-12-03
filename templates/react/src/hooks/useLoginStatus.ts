import type { AudiotoolClient } from "@audiotool/nexus";
import { audiotool } from "@audiotool/nexus";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * The possible states of the useLoginStatus hook.
 * - loading: The hook is still loading.
 * - loggedIn: The user is logged in and the client is available.
 * - loggedOut: The user is logged out and the login function is available.
 * - error: The hook encountered an error. Provides a retry function to try again.
 */
export type UseLoginStatusResult =
  | { case: "loading" }
  | { case: "loggedIn"; client: AudiotoolClient }
  | { case: "loggedOut"; login: () => void }
  | { case: "error"; error: string; retry: () => void };

/**
 * Checks login status and provides authenticated client when logged in.
 *
 * @example
 * ```tsx
 * const loginStatus = useLoginStatus()
 * if (loginStatus.case === 'loggedOut') {
 *   return <button onClick={loginStatus.login}>Log In</button>
 * }
 * if (loginStatus.case === 'loggedIn') {
 *   return <Dashboard client={loginStatus.client} />
 * }
 * ```
 */
export const useLoginStatus = (): UseLoginStatusResult => {
  const [state, setState] = useState<UseLoginStatusResult>({ case: "loading" });
  const isMountedRef = useRef(true);
  const clientId = "de492211-42ba-436e-9837-7f52597bb31e";

  const checkLogin = useCallback(async () => {
    if (!isMountedRef.current) return;
    setState({ case: "loading" });

    try {
      const at = await audiotool({
        clientId,
        redirectUrl: window.location.origin + "/",
        scope: "project:write",
      });

      if (!isMountedRef.current) return;

      if (at.status === "authenticated") {
        // at is the client
        setState({ case: "loggedIn", client: at });
      } else if (at.error) {
        setState({
          case: "error",
          error: at.error.message,
          retry: at.login,
        });
      } else {
        setState({
          case: "loggedOut",
          login: at.login,
        });
      }
    } catch (err) {
      if (!isMountedRef.current) return;
      console.error("Login initialization error:", err);
      setState({
        case: "error",
        error: (err as Error).message,
        retry: checkLogin, // This is fine - captures the latest checkLogin
      });
    }
  }, [clientId]);

  useEffect(() => {
    isMountedRef.current = true; // Reset on mount
    checkLogin();

    return () => {
      isMountedRef.current = false;
    };
  }, [checkLogin]);

  return state;
};
