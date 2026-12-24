/**
 * Only ever send people to a path already inside this app. The value is
 * visitor-controlled: "/foo" is fine, "//evil.com" (protocol-relative) and
 * "https://evil.com" are not.
 */
export function safeNextPath(value: unknown): string | null {
  return typeof value === "string" && /^\/(?![/\\])/.test(value) ? value : null;
}
