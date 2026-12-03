import { audiotool, type AudiotoolClient } from "@audiotool/nexus";

/** Managed login in the current tab */
export type LoginManager = {
  readonly status: SvelteLoginStatus;
};

export type SvelteLoginStatus =
  /** waiting for login status */
  | {
      type: "loading";
    }
  /** status is logged in  */
  | {
      type: "logged-in";
      userName: string;
      logout: () => void;
      client: AudiotoolClient;
    }
  /** status is logged out  */
  | {
      type: "logged-out";
      login: () => void;
    }
  /** something went wrong */
  | {
      type: "error";
      error: Error;
      recover: () => void;
    };

export const audiotoolLoginManager = (
  ...props: Parameters<typeof audiotool>
): LoginManager => {
  let status = $state<SvelteLoginStatus>({ type: "loading" });
  audiotool(...props).then(
    (at) => {
      if (at.status === "authenticated") {
        status = {
          type: "logged-in",
          logout: at.logout,
          userName: at.userName,
          client: at,
        };
        return;
      }
      if (at.error !== undefined) {
        status = { type: "error", error: at.error, recover: at.login };
        return;
      }
      status = { type: "logged-out", login: at.login };
    },
    (error: unknown) => {
      status = {
        type: "error",
        error: error instanceof Error ? error : new Error(String(error)),
        recover: () => window.location.reload(),
      };
    }
  );
  return {
    get status(): SvelteLoginStatus {
      return status;
    },
  };
};
