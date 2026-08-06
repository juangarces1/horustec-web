import axios from 'axios';

// Default vacío = paths relativos al origin. Next.js rewrites (ver
// next.config.ts) proxea /api/* al backend .NET upstream. Así funciona
// igual en LAN (http://192.168.1.3:3000) e internet (Cloudflare tunnel).
// Si NEXT_PUBLIC_API_URL está seteado, override (útil para debug contra
// otro backend).
const apiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? "",
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor for adding auth token
apiClient.interceptors.request.use(
  (config) => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // Un 401 del propio login significa "credenciales incorrectas", no sesión
    // vencida: redirigir ahí recarga la página y borra el mensaje de error
    // antes de que el usuario alcance a leerlo.
    const isLoginAttempt = error.config?.url?.includes('/api/auth/login') ?? false;

    if (error.response?.status === 401 && !isLoginAttempt) {
      // Token expirado o inválido — limpiar sesión y redirigir al login
      if (typeof window !== 'undefined') {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;
