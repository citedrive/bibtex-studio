/**
 * Converts a UTF-8 string to base64 encoding
 * @param str - The UTF-8 string to encode
 * @returns The base64 encoded string
 */
export function utf8_to_b64(str: string): string {
  return window.btoa(unescape(encodeURIComponent(str)));
}
