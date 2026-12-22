const TOKEN_KEY = 'opspulse.token';

export const token = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (value) => localStorage.setItem(TOKEN_KEY, value),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

/** One place for every API call: adds the token and normalises errors. */
export async function api(path, { method = 'GET', body, signal } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (token.get()) headers.Authorization = `Bearer ${token.get()}`;

  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body && JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('Cannot reach the server. Check your connection and try again', {
      cause: error,
    });
  }

  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    // An expired session on any page sends the user back to sign-in.
    if (response.status === 401 && !path.startsWith('/auth/login')) {
      token.clear();
      window.dispatchEvent(new Event('auth:expired'));
    }
    const error = new Error(data.error || 'The server is not responding. Try again in a moment');
    error.details = data.details;
    throw error;
  }
  return data;
}
