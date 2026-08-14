'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { setupApi } from '@/lib/api/setup';
import type {
  ApplyStationSetupRequest,
  DiscoveredNozzleDto,
  StationDiscoveryDto,
} from '@/types/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Fuel,
  Gauge,
  Loader2,
  Radar,
  ShieldAlert,
  Wrench,
} from 'lucide-react';

// ---------------------------------------------------------------------------
// Estado del borrador
// ---------------------------------------------------------------------------

type ProductDraft = { name: string; price: string; decimals: string };
type TankDraft = { name: string; capacity: string };
type PumpDraft = { number: string; name: string; requiresIdentifier: boolean };

type Draft = {
  concentratorName: string;
  products: Record<string, ProductDraft>;
  tanks: Record<number, TankDraft>;
  pumps: Record<string, PumpDraft>;
};

const wiringKey = (channel: number, address: string) => `${channel}-${address}`;

/**
 * El borrador arranca con lo que el concentrador ya sabe: precio, capacidad por
 * defecto y numeracion sugerida. Los nombres arrancan vacios a proposito — es lo
 * unico que el equipo no puede decirnos, y adivinarlo es como se llego al catalogo
 * equivocado que estamos reemplazando.
 */
function buildDraft(discovery: StationDiscoveryDto): Draft {
  const products: Record<string, ProductDraft> = {};
  for (const p of discovery.products) {
    products[p.productCode] = {
      name: '',
      price: p.suggestedPrice != null ? String(p.suggestedPrice) : '',
      decimals: '0',
    };
  }

  const tanks: Record<number, TankDraft> = {};
  for (const t of discovery.tanks) {
    tanks[t.tankNumber] = { name: '', capacity: '10000' };
  }

  const pumps: Record<string, PumpDraft> = {};
  for (const p of discovery.pumps) {
    pumps[wiringKey(p.channel, p.address)] = {
      number: String(p.suggestedNumber),
      name: `Surtidor ${p.suggestedNumber}`,
      requiresIdentifier: false,
    };
  }

  return { concentratorName: 'Concentrador', products, tanks, pumps };
}

function getErrorMessage(error: unknown, fallback: string): string {
  const data = (error as { response?: { data?: unknown } })?.response?.data;
  if (typeof data === 'string') return data;
  const obj = data as { error?: string; detail?: string; message?: string } | undefined;
  return obj?.error ?? obj?.detail ?? obj?.message ?? fallback;
}

// ---------------------------------------------------------------------------
// Pasos
// ---------------------------------------------------------------------------

const STEPS = [
  { key: 'descubrir', label: 'Descubrir', icon: Radar },
  { key: 'productos', label: 'Productos', icon: Fuel },
  { key: 'tanques', label: 'Tanques', icon: Gauge },
  { key: 'surtidores', label: 'Surtidores', icon: Wrench },
  { key: 'aplicar', label: 'Revisar', icon: CheckCircle2 },
] as const;

function Stepper({ current }: { current: number }) {
  return (
    <ol className="mb-8 flex flex-wrap items-center gap-x-2 gap-y-3">
      {STEPS.map((step, index) => {
        const Icon = step.icon;
        const done = index < current;
        const active = index === current;
        return (
          <li key={step.key} className="flex items-center gap-2">
            <div
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-full border text-xs font-semibold transition-colors',
                active && 'border-slate-800 bg-slate-800 text-white',
                done && 'border-emerald-200 bg-emerald-50 text-emerald-600',
                !active && !done && 'border-slate-200 bg-white text-slate-400'
              )}
            >
              <Icon className="h-4 w-4" />
            </div>
            <span
              className={cn(
                'text-sm',
                active ? 'font-semibold text-slate-900' : 'text-slate-400'
              )}
            >
              {step.label}
            </span>
            {index < STEPS.length - 1 && (
              <span className="mx-1 hidden h-px w-6 bg-slate-200 sm:block" />
            )}
          </li>
        );
      })}
    </ol>
  );
}

// ---------------------------------------------------------------------------
// Mapa por posicion — el mismo agrupamiento que usamos para leer la pista
// ---------------------------------------------------------------------------

function PositionMap({
  nozzles,
  productName,
}: {
  nozzles: DiscoveredNozzleDto[];
  productName: (code: string) => string;
}) {
  const byPosition = useMemo(() => {
    const groups = new Map<number, DiscoveredNozzleDto[]>();
    for (const n of nozzles) {
      const list = groups.get(n.position) ?? [];
      list.push(n);
      groups.set(n.position, list);
    }
    return [...groups.entries()].sort((a, b) => a[0] - b[0]);
  }, [nozzles]);

  return (
    <div className="space-y-4">
      {byPosition.map(([position, list]) => {
        const productos = [...new Set(list.map((n) => n.productCode))];
        return (
          <div key={position} className="overflow-hidden rounded-lg border border-slate-200">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-slate-100 bg-slate-50 px-4 py-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Posicion {position}
              </span>
              <span className="text-sm font-semibold text-slate-900">
                {productos.map((c) => productName(c)).join(' · ')}
              </span>
              <span className="ml-auto font-mono text-xs text-slate-400">
                {list.length} mangueras
              </span>
            </div>
            <div className="grid grid-cols-2 gap-px bg-slate-100 sm:grid-cols-5 lg:grid-cols-10">
              {list
                .sort((a, b) => a.nozzleNumber - b.nozzleNumber)
                .map((n) => (
                  <div key={n.nozzleCode} className="bg-white px-3 py-2.5">
                    <p className="font-mono text-lg font-bold tabular-nums text-slate-900">
                      {n.nozzleCode}
                    </p>
                    <p className="font-mono text-[10px] text-slate-400">
                      C{n.channel}·D{n.address}·T{n.tankNumber}
                    </p>
                  </div>
                ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Pagina
// ---------------------------------------------------------------------------

export default function InstalacionPage() {
  const [step, setStep] = useState(0);
  const [discovery, setDiscovery] = useState<StationDiscoveryDto | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [applied, setApplied] = useState(false);

  const { data: status, isLoading: loadingStatus, refetch: refetchStatus } = useQuery({
    queryKey: ['setup-status'],
    queryFn: setupApi.getStatus,
    retry: false,
  });

  const discoverMutation = useMutation({
    mutationFn: () => setupApi.discover(),
    onSuccess: (data) => {
      setDiscovery(data);
      setDraft(buildDraft(data));
      toast.success(
        `${data.nozzlesFound} mangueras encontradas en ${data.pumps.length} surtidores`
      );
      setStep(1);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'No se pudo leer el concentrador')),
  });

  const applyMutation = useMutation({
    mutationFn: (payload: ApplyStationSetupRequest) => setupApi.apply(payload),
    onSuccess: () => {
      toast.success('Estacion configurada');
      setApplied(true);
      refetchStatus();
    },
    onError: (err) => toast.error(getErrorMessage(err, 'No se pudo guardar la configuracion')),
  });

  const productName = (code: string) => {
    const name = draft?.products[code]?.name?.trim();
    return name && name.length > 0 ? name : `Producto ${code}`;
  };

  // ── Guardas ───────────────────────────────────────────────────

  if (loadingStatus) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Cargando...
      </div>
    );
  }

  if (status?.isConfigured && !applied) {
    return (
      <div className="min-h-screen bg-slate-50 p-6 lg:p-8">
        <div className="mx-auto max-w-2xl">
          <Card className="border-amber-200 bg-amber-50/50">
            <CardContent className="flex items-start gap-3 py-6 text-amber-800">
              <ShieldAlert className="mt-0.5 h-5 w-5 flex-shrink-0" />
              <div className="space-y-2">
                <p className="font-semibold">La estacion ya esta configurada</p>
                <p className="text-sm">
                  Hay {status.nozzles} mangueras, {status.pumps} surtidores y {status.products}{' '}
                  productos cargados. El asistente de instalacion solo corre sobre un catalogo
                  vacio: reescribirlo dejaria las ventas historicas apuntando a productos que
                  ya no existen.
                </p>
                <Link href="/configuracion">
                  <Button variant="outline" size="sm" className="mt-2 gap-2">
                    <ArrowLeft className="h-4 w-4" /> Volver a Configuracion
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (applied) {
    return (
      <div className="min-h-screen bg-slate-50 p-6 lg:p-8">
        <div className="mx-auto max-w-2xl">
          <Card className="border-emerald-200 bg-emerald-50/50">
            <CardContent className="flex items-start gap-3 py-6 text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-5 w-5 flex-shrink-0" />
              <div className="space-y-2">
                <p className="font-semibold">Estacion configurada</p>
                <p className="text-sm">
                  Se cargaron {discovery?.products.length} productos, {discovery?.tanks.length}{' '}
                  tanques, {discovery?.pumps.length} surtidores y {discovery?.nozzlesFound}{' '}
                  mangueras, leidos del concentrador.
                </p>
                <Link href="/dashboard">
                  <Button size="sm" className="mt-2 gap-2">
                    Ir al panel <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // ── Envio ─────────────────────────────────────────────────────

  const handleApply = () => {
    if (!discovery || !draft) return;

    applyMutation.mutate({
      concentratorName: draft.concentratorName.trim() || 'Concentrador',
      products: discovery.products.map((p) => ({
        productCode: p.productCode,
        name: draft.products[p.productCode].name.trim(),
        currentPrice: Number(draft.products[p.productCode].price) || 0,
        priceDecimals: Number(draft.products[p.productCode].decimals) || 0,
      })),
      tanks: discovery.tanks.map((t) => ({
        tankNumber: t.tankNumber,
        name: draft.tanks[t.tankNumber].name.trim() || `Tanque ${t.tankNumber}`,
        capacityLiters: Number(draft.tanks[t.tankNumber].capacity) || 0,
      })),
      pumps: discovery.pumps.map((p) => {
        const d = draft.pumps[wiringKey(p.channel, p.address)];
        return {
          channel: p.channel,
          address: p.address,
          pumpNumber: Number(d.number) || p.suggestedNumber,
          name: d.name.trim(),
          requiresIdentifier: d.requiresIdentifier,
        };
      }),
      nozzles: discovery.nozzles,
    });
  };

  const productosCompletos =
    draft != null &&
    discovery != null &&
    discovery.products.every((p) => draft.products[p.productCode]?.name.trim().length > 0);

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-4xl p-6 lg:p-8">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-slate-600 to-slate-800 shadow-lg">
            <Wrench className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Instalacion</h1>
            <p className="text-sm text-slate-500">
              Arma el catalogo de la estacion leyendolo del concentrador
            </p>
          </div>
        </div>

        <Stepper current={step} />

        {/* ── Paso 0: descubrir ─────────────────────────────── */}
        {step === 0 && (
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Radar className="h-4 w-4 text-slate-500" /> Leer la pista
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <p className="text-sm text-slate-600">
                Se le pregunta al concentrador manguera por manguera como esta armada la pista:
                canal, direccion, posicion, tanque y codigo de producto. Es solo lectura — no
                se manda nada a las bombas ni se toca la base.
              </p>
              <p className="text-sm text-slate-500">
                El barrido puede tardar hasta un par de minutos.
              </p>
              <div className="flex justify-end border-t border-slate-100 pt-4">
                <Button
                  onClick={() => discoverMutation.mutate()}
                  disabled={discoverMutation.isPending}
                  className="gap-2"
                >
                  {discoverMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Leyendo el concentrador...
                    </>
                  ) : (
                    <>
                      <Radar className="h-4 w-4" /> Descubrir la pista
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* ── Paso 1: productos ─────────────────────────────── */}
        {step === 1 && discovery && draft && (
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Fuel className="h-4 w-4 text-slate-500" /> Nombrar los productos
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <p className="text-sm text-slate-600">
                El concentrador identifica los combustibles solo por codigo — no guarda el
                nombre. Los datos de al lado son los que reporta el equipo: uselos para
                reconocer cual es cual.
              </p>

              <div className="space-y-3">
                {discovery.products.map((p) => (
                  <div
                    key={p.productCode}
                    className="grid gap-3 rounded-lg border border-slate-100 bg-slate-50/60 p-4 sm:grid-cols-[auto_1fr_140px]"
                  >
                    <div className="space-y-1">
                      <Badge variant="outline" className="font-mono">
                        cod {p.productCode}
                      </Badge>
                      <p className="font-mono text-[11px] text-slate-400">
                        ventas: {p.fuelCode ?? '—'}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {p.nozzleCount} mangueras · tanque {p.tankNumbers.join(', ')}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-slate-600">Nombre</label>
                      <Input
                        value={draft.products[p.productCode].name}
                        placeholder="Super, Regular, Diesel..."
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            products: {
                              ...draft.products,
                              [p.productCode]: {
                                ...draft.products[p.productCode],
                                name: e.target.value,
                              },
                            },
                          })
                        }
                        className="bg-white"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-slate-600">
                        Precio en la maquina
                      </label>
                      <Input
                        type="number"
                        value={draft.products[p.productCode].price}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            products: {
                              ...draft.products,
                              [p.productCode]: {
                                ...draft.products[p.productCode],
                                price: e.target.value,
                              },
                            },
                          })
                        }
                        className="bg-white tabular-nums"
                      />
                      <p className="font-mono text-[10px] text-slate-400">
                        crudo: {p.rawPrice ?? '—'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-between border-t border-slate-100 pt-4">
                <Button variant="outline" onClick={() => setStep(0)} className="gap-2">
                  <ArrowLeft className="h-4 w-4" /> Atras
                </Button>
                <Button
                  onClick={() => setStep(2)}
                  disabled={!productosCompletos}
                  className="gap-2"
                >
                  Continuar <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* ── Paso 2: tanques ───────────────────────────────── */}
        {step === 2 && discovery && draft && (
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Gauge className="h-4 w-4 text-slate-500" /> Tanques
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <p className="text-sm text-slate-600">
                Que producto sale de cada tanque ya viene de la pista, no hay que decirlo.
                Solo falta el nombre y la capacidad.
              </p>

              <div className="space-y-3">
                {discovery.tanks.map((t) => (
                  <div
                    key={t.tankNumber}
                    className="grid gap-3 rounded-lg border border-slate-100 bg-slate-50/60 p-4 sm:grid-cols-[auto_1fr_160px]"
                  >
                    <div className="space-y-1">
                      <Badge variant="outline" className="font-mono">
                        tanque {t.tankNumber}
                      </Badge>
                      <p className="text-[11px] text-slate-500">
                        {productName(t.productCode)} · {t.nozzleCount} mangueras
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-slate-600">Nombre</label>
                      <Input
                        value={draft.tanks[t.tankNumber].name}
                        placeholder={`Tanque ${productName(t.productCode)}`}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            tanks: {
                              ...draft.tanks,
                              [t.tankNumber]: {
                                ...draft.tanks[t.tankNumber],
                                name: e.target.value,
                              },
                            },
                          })
                        }
                        className="bg-white"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-slate-600">
                        Capacidad (litros)
                      </label>
                      <Input
                        type="number"
                        value={draft.tanks[t.tankNumber].capacity}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            tanks: {
                              ...draft.tanks,
                              [t.tankNumber]: {
                                ...draft.tanks[t.tankNumber],
                                capacity: e.target.value,
                              },
                            },
                          })
                        }
                        className="bg-white tabular-nums"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-between border-t border-slate-100 pt-4">
                <Button variant="outline" onClick={() => setStep(1)} className="gap-2">
                  <ArrowLeft className="h-4 w-4" /> Atras
                </Button>
                <Button onClick={() => setStep(3)} className="gap-2">
                  Continuar <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* ── Paso 3: surtidores ────────────────────────────── */}
        {step === 3 && discovery && draft && (
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Wrench className="h-4 w-4 text-slate-500" /> Surtidores
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <p className="text-sm text-slate-600">
                Cada combinacion de canal y direccion es una cara. El concentrador no dice
                cual es el surtidor 1 en pista — eso lo numera usted.
              </p>

              <div className="space-y-3">
                {discovery.pumps.map((p) => {
                  const key = wiringKey(p.channel, p.address);
                  return (
                    <div
                      key={key}
                      className="grid gap-3 rounded-lg border border-slate-100 bg-slate-50/60 p-4 sm:grid-cols-[auto_100px_1fr]"
                    >
                      <div className="space-y-1">
                        <Badge variant="outline" className="font-mono">
                          C{p.channel} · D{p.address}
                        </Badge>
                        <p className="font-mono text-[11px] text-slate-500">
                          mangueras {p.nozzleNumbers.join(', ')}
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-slate-600">Numero</label>
                        <Input
                          type="number"
                          value={draft.pumps[key].number}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              pumps: {
                                ...draft.pumps,
                                [key]: { ...draft.pumps[key], number: e.target.value },
                              },
                            })
                          }
                          className="bg-white tabular-nums"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-medium text-slate-600">Nombre</label>
                        <Input
                          value={draft.pumps[key].name}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              pumps: {
                                ...draft.pumps,
                                [key]: { ...draft.pumps[key], name: e.target.value },
                              },
                            })
                          }
                          className="bg-white"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-between border-t border-slate-100 pt-4">
                <Button variant="outline" onClick={() => setStep(2)} className="gap-2">
                  <ArrowLeft className="h-4 w-4" /> Atras
                </Button>
                <Button onClick={() => setStep(4)} className="gap-2">
                  Continuar <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* ── Paso 4: revisar y aplicar ─────────────────────── */}
        {step === 4 && discovery && draft && (
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <CheckCircle2 className="h-4 w-4 text-slate-500" /> Revisar
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex flex-wrap gap-x-6 gap-y-2 rounded-lg border border-slate-100 bg-slate-50/60 px-4 py-3 text-sm">
                <span>
                  <b className="tabular-nums">{discovery.nozzlesFound}</b>{' '}
                  <span className="text-slate-500">mangueras</span>
                </span>
                <span>
                  <b className="tabular-nums">{discovery.pumps.length}</b>{' '}
                  <span className="text-slate-500">surtidores</span>
                </span>
                <span>
                  <b className="tabular-nums">{discovery.products.length}</b>{' '}
                  <span className="text-slate-500">productos</span>
                </span>
                <span>
                  <b className="tabular-nums">{discovery.tanks.length}</b>{' '}
                  <span className="text-slate-500">tanques</span>
                </span>
              </div>

              <PositionMap nozzles={discovery.nozzles} productName={productName} />

              <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-4">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Productos
                </p>
                <ul className="space-y-1 text-sm">
                  {discovery.products.map((p) => (
                    <li key={p.productCode} className="flex justify-between gap-4">
                      <span className="text-slate-700">
                        {draft.products[p.productCode].name}{' '}
                        <span className="font-mono text-xs text-slate-400">
                          (cod {p.productCode} · ventas {p.fuelCode})
                        </span>
                      </span>
                      <span className="font-mono tabular-nums text-slate-600">
                        {draft.products[p.productCode].price}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <p className="text-sm text-slate-500">
                Al aplicar se escribe el catalogo completo de una sola vez. Despues de esto el
                asistente queda bloqueado: para cambiar algo se edita desde las pantallas
                normales.
              </p>

              <div className="flex justify-between border-t border-slate-100 pt-4">
                <Button variant="outline" onClick={() => setStep(3)} className="gap-2">
                  <ArrowLeft className="h-4 w-4" /> Atras
                </Button>
                <Button
                  onClick={handleApply}
                  disabled={applyMutation.isPending}
                  className="gap-2"
                >
                  {applyMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  Aplicar configuracion
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
