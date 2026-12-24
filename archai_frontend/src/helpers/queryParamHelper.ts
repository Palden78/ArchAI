/**
 * Converts an object of parameters to a query string
 * @param params Object containing key-value pairs to convert to query parameters
 * @returns Query string with parameters, or empty string if no parameters
 */
export function buildQueryString(params: Record<string, any>): string {
  const filteredParams = Object.fromEntries(
    Object.entries(params).filter(([_, value]) => value !== undefined && value !== null)
  );
  
  const queryString = new URLSearchParams(filteredParams).toString();
  return queryString ? `?${queryString}` : '';
}

/**
 * Builds a URL with query parameters
 * @param baseUrl Base URL without query parameters
 * @param params Object containing key-value pairs to convert to query parameters
 * @returns Full URL with query parameters
 */
export function buildUrlWithParams(baseUrl: string, params: Record<string, any>): string {
  const queryString = buildQueryString(params);
  return `${baseUrl}${queryString}`;
}