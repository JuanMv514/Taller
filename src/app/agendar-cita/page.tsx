import { BookingWizard } from '@/components/booking/BookingWizard';
import { DayAvailability, getAvailabilityScheduleFromSupabase } from '@/lib/repairs-service';
import { getAvailableBusinessDays, getSlotsTemplateForIsoDate } from '@/lib/timezone';

export const dynamic = 'force-dynamic';

interface AgendarCitaPageProps {
  searchParams: Promise<{ servicio?: string }>;
}

export default async function AgendarCitaPage({ searchParams }: AgendarCitaPageProps) {
  const params = await searchParams;

  let initialDays: DayAvailability[];
  try {
    initialDays = await getAvailabilityScheduleFromSupabase();
  } catch {
    initialDays = getAvailableBusinessDays(4).map((day) => ({
      ...day,
      slots: getSlotsTemplateForIsoDate(day.isoDate).map((slot) => ({
        slot,
        available: true,
      })),
    }));
  }

  return (
    <BookingWizard
      initialServiceId={params.servicio}
      initialDays={initialDays}
    />
  );
}
