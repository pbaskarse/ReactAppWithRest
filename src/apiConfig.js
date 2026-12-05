export const API_BASE_URL = import.meta.env.PROD
  ? 'https://crud-rest-api-ou0z.onrender.com'
  : '';

/**
 * Reusable fetch wrapper that automatically prefixes API_BASE_URL,
 * includes cookies (auth_token), and sets JSON content headers.
 */
export async function apiFetch(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;

  const config = {
    ...options,
    credentials: 'include', // Required for sending/receiving auth_token cookies
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  };

  const response = await fetch(url, config);

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(errorText || `Request failed with status ${response.status}`);
  }

  // Handle empty responses (such as 204 No Content on DELETE/PUT)
  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    return response.json();
  }

  return null;
}
