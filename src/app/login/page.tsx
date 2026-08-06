'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, Eye, EyeOff, Fuel, Loader2 } from 'lucide-react';
import { authApi } from '@/lib/api/auth';
import { PRODUCT_COLORS } from '@/lib/nozzle-products';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

// El riel de color del borde reutiliza la paleta canonica de productos: es el
// mismo codigo de color que el operador ve en las mangueras del surtidor.
const GRADE_RAIL = [
  PRODUCT_COLORS.Super,
  PRODUCT_COLORS.Regular,
  PRODUCT_COLORS.Diesel,
  PRODUCT_COLORS.Exonerado,
];

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await authApi.login({ username, password });
      authApi.setToken(response.accessToken);
      localStorage.setItem('user', JSON.stringify({
        username: username,
        role: response.role,
      }));
      router.push('/');
    } catch (err: any) {
      console.error('Login error:', err);
      if (err.code === 'ERR_NETWORK') {
        setError('No se puede conectar con el servidor. Verifique que el backend esté corriendo.');
      } else if (err.response?.status === 401) {
        // El backend responde en ingles; la interfaz habla español.
        setError('Usuario o contraseña incorrectos.');
      } else if (err.response) {
        const data = err.response.data;
        const msg = data?.error || data?.detail || data?.message || data?.title || (typeof data === 'string' ? data : null);
        setError(msg || `Error del servidor (${err.response.status})`);
      } else {
        setError('Error de conexión al servidor');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-50 p-4">
      {/* Retícula técnica de fondo, muy tenue: da textura de panel sin competir. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.55]"
        style={{
          backgroundImage:
            'radial-gradient(circle at center, rgb(148 163 184 / 0.35) 1px, transparent 1px)',
          backgroundSize: '22px 22px',
        }}
      />
      <main className="relative w-full max-w-[27rem]">
        <div className="animate-in fade-in slide-in-from-bottom-3 duration-500 motion-reduce:animate-none">
          <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xl shadow-slate-900/[0.06]">
            {/* Riel de grados: el codigo de color de las mangueras del surtidor. */}
            <div aria-hidden className="absolute inset-y-0 left-0 flex w-2 flex-col">
              {GRADE_RAIL.map((color) => (
                <div key={color} className="flex-1" style={{ backgroundColor: color }} />
              ))}
            </div>

            {/* Cabecera: banda tenue que le da estructura a la tarjeta y un
                borde con el que el riel de color se alinea. */}
            <header className="border-b border-slate-100 bg-slate-50/70 py-7 pl-10 pr-7 sm:pl-11 sm:pr-8">
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-red-500 to-rose-600 shadow-md shadow-red-500/25">
                  <Fuel className="h-[22px] w-[22px] text-white" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-[26px] font-semibold leading-none tracking-tight text-slate-900">
                    FuelRed
                  </h1>
                  <p className="mt-2 font-mono text-[10.5px] font-medium uppercase tracking-[0.18em] text-slate-400">
                    Control de Surtidores
                  </p>
                </div>
              </div>
            </header>

            <div className="py-7 pl-10 pr-7 sm:pl-11 sm:pr-8">
              <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                <div className="space-y-2">
                  <Label htmlFor="username" className="text-[13px] font-medium text-slate-700">
                    Usuario
                  </Label>
                  <Input
                    id="username"
                    type="text"
                    autoComplete="username"
                    autoFocus
                    autoCapitalize="none"
                    spellCheck={false}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="h-10 bg-slate-50/60"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password" className="text-[13px] font-medium text-slate-700">
                    Contraseña
                  </Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyUp={(e) => setCapsLock(e.getModifierState('CapsLock'))}
                      onKeyDown={(e) => setCapsLock(e.getModifierState('CapsLock'))}
                      onBlur={() => setCapsLock(false)}
                      className="h-10 bg-slate-50/60 pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      className="absolute right-0 top-0 flex h-10 w-10 items-center justify-center rounded-md text-slate-400 transition-colors hover:text-slate-600 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {capsLock && (
                    <p className="flex items-center gap-1.5 text-[12px] text-amber-600">
                      <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />
                      Bloq Mayús está activado
                    </p>
                  )}
                </div>

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-lg border border-red-100 bg-red-50 px-3.5 py-3 text-[13px] leading-snug text-red-800"
                  >
                    <AlertCircle className="mt-px h-4 w-4 flex-shrink-0 text-red-500" />
                    <span>{error}</span>
                  </div>
                )}

                <Button
                  type="submit"
                  disabled={loading}
                  className="h-10 w-full bg-gradient-to-br from-red-500 to-rose-600 font-medium text-white shadow-md shadow-red-500/20 transition-shadow hover:shadow-lg hover:shadow-red-500/30 disabled:opacity-70"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                      Verificando…
                    </>
                  ) : (
                    'Iniciar sesión'
                  )}
                </Button>
              </form>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
