// IDE sign-in: the access token the `mc` module sends with every command.
//
// A sign-in link looks like http://host:8000/#token=<JWT> (see `python -m app.cli token`).
// The fragment never reaches the server; the token is kept in localStorage and removed
// from the address bar, so it does not stay in the history or get copied with the URL.

const STORAGE_KEY = "mc-ide-token";
const HASH_KEY = "token";

/**
 * Takes a token from the address, if there is one, and returns the token to use.
 * @returns {string | null} The token, or null when the IDE was never signed in.
 */
export function loadToken() {
  const params = new URLSearchParams(location.hash.slice(1));
  const fromLink = params.get(HASH_KEY);
  if (fromLink) {
    localStorage.setItem(STORAGE_KEY, fromLink);
    history.replaceState(null, "", location.pathname + location.search);
  }
  return localStorage.getItem(STORAGE_KEY);
}
