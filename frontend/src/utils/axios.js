import axios from 'axios';

const configuredURL = import.meta.env.VITE_API_URL || '';
const localAPI = /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(configuredURL);

// The Vercel production site proxies /api so browsers keep session cookies first-party.
const proxyAPI = window.location.hostname === 'zeng-five.vercel.app';
const instance = axios.create({
  baseURL: proxyAPI || (import.meta.env.PROD && localAPI) ? '' : configuredURL,
  withCredentials: true,
  timeout: 15000,
  headers: { 'X-MovieLoom': '1' },
});

export default instance;
