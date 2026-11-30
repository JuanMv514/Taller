import { TrackingClient } from '@/components/tracking/TrackingClient';

interface SeguirCarroPageProps {
  searchParams: Promise<{ placa?: string; digitos?: string }>;
}

export default async function SeguirCarroPage({ searchParams }: SeguirCarroPageProps) {
  const params = await searchParams;

  return (
    <TrackingClient
      initialPlate={params.placa}
      initialDigits={params.digitos}
    />
  );
}
