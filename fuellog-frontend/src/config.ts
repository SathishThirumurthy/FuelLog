// Backend base URL (includes /api). Set VITE_API_URL at build time, e.g.
//   VITE_API_URL=https://fuellog-api.onrender.com/api
// Falls back to local dev server.
export const API_BASE: string =
  ((import.meta.env.VITE_API_URL as string | undefined) || 'http://localhost:3001/api').replace(/\/+$/, '');
