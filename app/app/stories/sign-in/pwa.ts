// The host service of the PWA stories: a sign-in machine that waits for a click, as a plain
// object. The real machine needs the server and GitHub; the screens read only these fields.
import { SignInState } from '@kiln/web'

export function signedOutHost(fields: { error?: string | null; signedOut?: boolean } = {}) {
  return {
    signIn: {
      matches: (state: unknown) => state === SignInState.SignedOut,
      error: fields.error ?? null,
      signIn() {},
    },
    signedOut: fields.signedOut ?? false,
    accounts: [],
    account: null,
  }
}
