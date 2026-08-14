'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { pumpsApi } from '@/lib/api/pumps';
import { productsApi } from '@/lib/api/products';
import type { PumpDto } from '@/types/api';

/**
 * Catalogo de la estacion, leido del API.
 *
 * Hasta el 2026-08-13 el portal resolvia el nombre del producto de cada manguera con
 * tablas escritas a mano — siete copias repartidas entre `lib/`, paginas y componentes,
 * todas con la pista de San Gerardo (manguera 01 = Super, 02 = Regular...). En cualquier
 * otra estacion mostraban el combustible equivocado sin dar error, y seguian mostrandolo
 * aunque la base estuviera vacia.
 *
 * Ahora el catalogo sale de `/api/pumps` (manguera -> producto) y `/api/products`
 * (codigo de venta -> producto), que es lo que el asistente de instalacion escribe.
 */

export interface ProductStyle {
  /** Color solido para graficos y puntos. */
  color: string;
  /** Clases de Tailwind para chips y badges. */
  badge: string;
  /** Gradiente para tarjetas grandes (seleccion de manguera en preset). */
  gradient: string;
  /** Emoji decorativo. Los productos que no reconocemos usan el generico. */
  icon: string;
}

export interface CatalogProduct {
  id: string;
  name: string;
  /** Codigo con el que las ventas identifican el combustible (hex). */
  fuelCode: string | null;
  style: ProductStyle;
}

/** Sin producto asignado: la manguera existe pero nadie la mapeo todavia. */
export const UNASSIGNED = 'Sin asignar';

export const UNASSIGNED_STYLE: ProductStyle = {
  color: '#94a3b8',
  badge: 'bg-slate-100 text-slate-600 border-slate-200',
  gradient: 'bg-gradient-to-br from-slate-600 to-slate-800',
  icon: '⛽',
};

/**
 * Los cuatro nombres de siempre conservan su color, para que las estaciones que ya
 * existen no cambien de aspecto al migrar. Cualquier otro nombre toma un color de la
 * paleta, asignado de forma estable por orden alfabetico.
 */
const NAMED_STYLES: Record<string, ProductStyle> = {
  super: {
    color: '#ef4444',
    badge: 'bg-indigo-100 text-indigo-700 border-indigo-200',
    gradient: 'bg-gradient-to-br from-indigo-500 to-indigo-700',
    icon: '⭐',
  },
  regular: {
    color: '#f59e0b',
    badge: 'bg-red-100 text-red-700 border-red-200',
    gradient: 'bg-gradient-to-br from-red-500 to-red-700',
    icon: '⛽',
  },
  diesel: {
    color: '#3b82f6',
    badge: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    gradient: 'bg-gradient-to-br from-green-500 to-green-700',
    icon: '🚛',
  },
  exonerado: {
    color: '#10b981',
    badge: 'bg-sky-100 text-sky-700 border-sky-200',
    gradient: 'bg-gradient-to-br from-blue-500 to-blue-700',
    icon: '🔰',
  },
};

const PALETTE: ProductStyle[] = [
  { color: '#6366f1', badge: 'bg-violet-100 text-violet-700 border-violet-200', gradient: 'bg-gradient-to-br from-violet-500 to-violet-700', icon: '⛽' },
  { color: '#ec4899', badge: 'bg-pink-100 text-pink-700 border-pink-200', gradient: 'bg-gradient-to-br from-pink-500 to-pink-700', icon: '⛽' },
  { color: '#14b8a6', badge: 'bg-teal-100 text-teal-700 border-teal-200', gradient: 'bg-gradient-to-br from-teal-500 to-teal-700', icon: '⛽' },
  { color: '#f97316', badge: 'bg-orange-100 text-orange-700 border-orange-200', gradient: 'bg-gradient-to-br from-orange-500 to-orange-700', icon: '⛽' },
  { color: '#8b5cf6', badge: 'bg-purple-100 text-purple-700 border-purple-200', gradient: 'bg-gradient-to-br from-purple-500 to-purple-700', icon: '⛽' },
  { color: '#0ea5e9', badge: 'bg-cyan-100 text-cyan-700 border-cyan-200', gradient: 'bg-gradient-to-br from-cyan-500 to-cyan-700', icon: '⛽' },
];

function assignStyles(names: string[]): Record<string, ProductStyle> {
  const styles: Record<string, ProductStyle> = {};
  let next = 0;

  for (const name of [...names].sort((a, b) => a.localeCompare(b))) {
    const known = NAMED_STYLES[name.trim().toLowerCase()];
    styles[name] = known ?? PALETTE[next++ % PALETTE.length];
  }

  return styles;
}

export interface NozzleCatalog {
  isLoading: boolean;
  /** Hay al menos una manguera con producto. Si es false, la estacion no esta configurada. */
  isReady: boolean;
  products: CatalogProduct[];
  pumps: PumpDto[];
  /** Producto de una manguera por su codigo ("01".."48"). */
  productByNozzle: (nozzleCode: string) => CatalogProduct | undefined;
  /** Producto por el codigo que traen las ventas. */
  productByFuelCode: (fuelCode: string | null | undefined) => CatalogProduct | undefined;
  /** Nombre de la manguera, o "Sin asignar". */
  nameByNozzle: (nozzleCode: string) => string;
  /** Nombre por codigo de venta, o "Sin asignar". */
  nameByFuelCode: (fuelCode: string | null | undefined) => string;
  /** Estilo por nombre de producto. Sirve para datos que ya vienen con el nombre resuelto. */
  styleFor: (productName: string | null | undefined) => ProductStyle;
  /** Numero de surtidor al que pertenece una manguera, o undefined si no esta en el catalogo. */
  pumpNumberByNozzle: (nozzleCode: string) => number | undefined;
  /** Codigos de las mangueras que surten un producto, por su codigo de venta. */
  nozzleCodesByFuelCode: (fuelCode: string | null | undefined) => string[];
}

/**
 * Agrupa mangueras por surtidor usando el catalogo.
 *
 * Sustituye al patron que habia repetido en varias pantallas: recorrer 10 surtidores
 * fijos cortando la lista de tres en tres. Eso solo funciona en una estacion de 10 caras
 * con 3 mangueras cada una; con 2 o 4 mangueras por cara arma surtidores inexistentes.
 *
 * Sin catalogo cargado devuelve cada manguera en su propio grupo, que es preferible a
 * inventar agrupaciones.
 */
export function groupNozzlesByPump<T extends { nozzleCode: string }>(
  items: T[],
  catalog: NozzleCatalog
): Array<{ pumpNumber: number; pumpName: string; nozzles: T[] }> {
  const byCode = new Map(items.map((i) => [i.nozzleCode, i]));

  if (catalog.pumps.length > 0) {
    return catalog.pumps
      .map((pump) => ({
        pumpNumber: pump.pumpNumber,
        pumpName: pump.name,
        nozzles: pump.nozzles
          .map((n) => byCode.get(n.code))
          .filter((x): x is T => x != null),
      }))
      .filter((group) => group.nozzles.length > 0);
  }

  return items.map((item) => ({
    pumpNumber: Number(item.nozzleCode),
    pumpName: `Manguera ${item.nozzleCode}`,
    nozzles: [item],
  }));
}

export function useNozzleCatalog(): NozzleCatalog {
  const pumpsQuery = useQuery({
    queryKey: ['pumps'],
    queryFn: pumpsApi.getAll,
    // El catalogo cambia en la instalacion y casi nunca despues.
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const productsQuery = useQuery({
    queryKey: ['products'],
    queryFn: () => productsApi.getAll(),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  return useMemo(() => {
    const pumps = pumpsQuery.data ?? [];
    const rawProducts = productsQuery.data ?? [];

    const styles = assignStyles(rawProducts.map((p) => p.name));

    const products: CatalogProduct[] = rawProducts.map((p) => ({
      id: p.id,
      name: p.name,
      fuelCode: p.fuelCode ?? null,
      style: styles[p.name] ?? UNASSIGNED_STYLE,
    }));

    const byId = new Map(products.map((p) => [p.id, p]));

    const byNozzle = new Map<string, CatalogProduct>();
    for (const pump of pumps) {
      for (const nozzle of pump.nozzles) {
        const product = byId.get(nozzle.productId);
        if (product) byNozzle.set(nozzle.code, product);
      }
    }

    const byFuelCode = new Map<string, CatalogProduct>();
    for (const p of products) {
      if (p.fuelCode) byFuelCode.set(p.fuelCode.toUpperCase(), p);
    }

    const styleByName = new Map(products.map((p) => [p.name, p.style]));

    const pumpNumberByCode = new Map<string, number>();
    const nozzleCodesByProductId = new Map<string, string[]>();
    for (const pump of pumps) {
      for (const nozzle of pump.nozzles) {
        pumpNumberByCode.set(nozzle.code, pump.pumpNumber);
        const list = nozzleCodesByProductId.get(nozzle.productId) ?? [];
        list.push(nozzle.code);
        nozzleCodesByProductId.set(nozzle.productId, list);
      }
    }

    return {
      isLoading: pumpsQuery.isLoading || productsQuery.isLoading,
      isReady: byNozzle.size > 0,
      products,
      pumps,
      productByNozzle: (code) => byNozzle.get(code),
      productByFuelCode: (code) => (code ? byFuelCode.get(code.toUpperCase()) : undefined),
      nameByNozzle: (code) => byNozzle.get(code)?.name ?? UNASSIGNED,
      nameByFuelCode: (code) =>
        (code ? byFuelCode.get(code.toUpperCase())?.name : undefined) ?? UNASSIGNED,
      styleFor: (name) => (name ? styleByName.get(name) ?? UNASSIGNED_STYLE : UNASSIGNED_STYLE),
      pumpNumberByNozzle: (code) => pumpNumberByCode.get(code),
      nozzleCodesByFuelCode: (code) => {
        const product = code ? byFuelCode.get(code.toUpperCase()) : undefined;
        return product ? (nozzleCodesByProductId.get(product.id) ?? []).slice().sort() : [];
      },
    };
  }, [pumpsQuery.data, pumpsQuery.isLoading, productsQuery.data, productsQuery.isLoading]);
}
