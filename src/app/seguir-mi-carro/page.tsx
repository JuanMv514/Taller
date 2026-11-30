import { TrackingClient } from '@/components/tracking/TrackingClient';

interface SeguirMiCarroPageProps {
  searchParams: Promise<{ placa?: string; digitos?: string }>;
}

export default async function SeguirMiCarroPage({ searchParams }: SeguirMiCarroPageProps) {
  const params = await searchParams;

  return (
    <TrackingClient
      initialPlate={params.placa}
      initialDigits={params.digitos}
    />
  );
}
