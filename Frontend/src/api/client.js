const API_URL = (import.meta.env.VITE_API_URL || 'https://kricbuzz-live.onrender.com').replace(/\/$/, '');

const TOKEN_KEY = 'krikbuzz_token';
const USER_KEY = 'krikbuzz_user';

export const getStoredToken = () => localStorage.getItem(TOKEN_KEY);

export const getStoredUser = () => {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const setAuthSession = (token, user) => {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
};

export const clearAuthSession = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
};

const request = async (path, options = {}) => {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || data.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
};

export const getProfile = async () => {
  const res = await request('/api/auth/getuser');
  return res.data || res.user || res;
};

export const login = async ({ email, password }) => {
  const res = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  const token = res.token;
  setAuthSession(token, res.user || null);
  const user = res.user || (await getProfile());
  setAuthSession(token, user);
  return { token, user };
};

export const signup = async ({ name, email, password }) => {
  const res = await request('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
  if (res.token && res.user) {
    setAuthSession(res.token, res.user);
    return { token: res.token, user: res.user };
  }
  return login({ email, password });
};

export const getMatches = () => request('/api/matches');

export const getBalls = (matchId, since) => {
  const query = since !== undefined && since !== null ? `?since=${since}` : '';
  return request(`/api/matches/${encodeURIComponent(matchId)}/balls${query}`);
};

export const simulateBall = (matchId) =>
  request(`/api/matches/${encodeURIComponent(matchId)}/simulate`, { method: 'POST' });

export const submitPrediction = (matchId, { innings, over, bucket }) =>
  request(`/api/matches/${encodeURIComponent(matchId)}/predictions`, {
    method: 'POST',
    body: JSON.stringify({ innings, over, bucket }),
  });

export const getLeaderboard = (matchId) =>
  request(`/api/matches/${encodeURIComponent(matchId)}/leaderboard`);

export const getChatMessages = (matchId) =>
  request(`/api/matches/${encodeURIComponent(matchId)}/chat`);

export const sendChatMessage = (matchId, text) =>
  request(`/api/matches/${encodeURIComponent(matchId)}/chat`, {
    method: 'POST',
    body: JSON.stringify({ text }),
  });

export const askMatch = (matchId, question) =>
  request(`/api/matches/${encodeURIComponent(matchId)}/ask`, {
    method: 'POST',
    body: JSON.stringify({ question }),
  });
