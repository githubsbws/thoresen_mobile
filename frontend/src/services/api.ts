import axios from 'axios';

export const API_BASE_URL = __DEV__
  ? 'http://localhost:3000/v1'
  : 'https://api-thorconn.24elearning.com/v1';

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// แนบ token อัตโนมัติทุก request (ถ้ามี)
let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
  if (token) {
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common['Authorization'];
  }
}

export function getAuthToken() {
  return authToken;
}
