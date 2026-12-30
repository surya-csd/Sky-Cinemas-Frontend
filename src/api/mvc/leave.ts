/** Leaves the React app for a legacy MVC page (a full page load, so the browser follows the server's own redirects). Replaced in tests. */
export function leaveToMvc(url: string) {
  window.location.assign(url)
}
