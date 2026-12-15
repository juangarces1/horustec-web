'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function PreciosProgramadosPage() {
  return (
    <div className="p-6">
      <Card>
        <CardHeader>
          <CardTitle>Precios programados</CardTitle>
          <CardDescription>Esta pantalla ya no se usa.</CardDescription>
        </CardHeader>
        <CardContent>
          <p>Los cambios de precio se programan desde FuelRed → Pista → Precios.</p>
        </CardContent>
      </Card>
    </div>
  );
}
