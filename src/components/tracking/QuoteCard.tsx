import { RepairStage } from '@/lib/schemas';
import { formatCOP } from '@/lib/timezone';

interface QuoteCardProps {
  cotizacionMontoCop: number | null;
  cotizacionDetalle: string | null;
  cotizacionAprobadaAt: string | null;
  stage: RepairStage;
  isApproving: boolean;
  approveError: string | null;
  onApprove: () => void;
}

export function QuoteCard({
  cotizacionMontoCop,
  cotizacionDetalle,
  cotizacionAprobadaAt,
  stage,
  isApproving,
  approveError,
  onApprove,
}: QuoteCardProps) {
  const hasQuote = cotizacionMontoCop !== null || Boolean(cotizacionDetalle?.trim());

  if (!hasQuote) {
    return (
      <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-sm">
        <header className="flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span
              className="material-symbols-outlined text-light-on-surface text-title-lg"
              aria-hidden="true"
            >
              receipt_long
            </span>
            <h2 className="font-headline text-title-lg text-light-on-surface">Cotización</h2>
          </div>
          <span className="font-body text-label-sm text-light-on-surface-variant">
            Pendiente de diagnóstico
          </span>
        </header>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Aún no hemos emitido el desglose de repuestos y mano de obra. En cuanto terminemos la
          revisión técnica verás aquí el valor exacto en COP para tu aprobación.
        </p>
      </article>
    );
  }

  const canApprove = stage === 'cotizacion_lista';
  const isApproved =
    stage === 'en_reparacion' || stage === 'listo_para_recoger' || stage === 'entregado';

  const detailLines = (cotizacionDetalle ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md">
      <header className="flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <span
            className="material-symbols-outlined text-light-on-surface text-title-lg"
            aria-hidden="true"
          >
            receipt_long
          </span>
          <h2 className="font-headline text-title-lg text-light-on-surface">Cotización</h2>
        </div>
        <span className="font-body text-label-sm text-light-on-surface-variant">
          Valor cerrado COP
        </span>
      </header>

      <div className="flex flex-col gap-gutter-sm pt-gutter-xs">
        {detailLines.length > 0 && (
          <div className="flex flex-col gap-2 py-2 border-b border-light-outline-variant">
            {detailLines.map((line, index) => (
              <p key={`${index}-${line}`} className="font-body text-body-md text-light-on-surface">
                {line}
              </p>
            ))}
          </div>
        )}

        {cotizacionMontoCop !== null && (
          <div className="flex items-center justify-between gap-gutter-sm pt-2">
            <span className="font-headline text-title-lg text-light-on-surface">
              Total cotización
            </span>
            <span className="font-mono text-headline-sm text-light-on-surface tabular-nums whitespace-nowrap">
              {formatCOP(cotizacionMontoCop)}
            </span>
          </div>
        )}
      </div>

      {canApprove && (
        <div className="flex flex-col gap-gutter-sm pt-gutter-xs">
          {approveError && (
            <div
              role="alert"
              className="rounded bg-error-container text-on-error-container border border-error p-gutter-sm font-body text-body-md"
            >
              {approveError}
            </div>
          )}

          <button
            type="button"
            disabled={isApproving}
            onClick={onApprove}
            className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3.5 rounded bg-success text-on-success font-label text-label-lg transition-colors duration-state-change hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-on-surface disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              check_circle
            </span>
            <span>
              {isApproving
                ? 'Aprobando cotización...'
                : cotizacionMontoCop !== null
                  ? `Aprobar cotización (${formatCOP(cotizacionMontoCop)})`
                  : 'Aprobar cotización'}
            </span>
          </button>

          <span className="font-body text-label-sm text-light-on-surface-variant text-center">
            No realizaremos ningún trabajo adicional sin tu autorización previa.
          </span>
        </div>
      )}

      {isApproved && (
        <div className="rounded bg-success-container text-on-success-container p-gutter-md flex items-center gap-gutter-sm">
          <span className="material-symbols-outlined text-title-lg shrink-0" aria-hidden="true">
            check_circle
          </span>
          <div className="flex flex-col">
            <span className="font-label text-label-lg">
              {stage === 'entregado'
                ? 'Vehículo entregado'
                : stage === 'listo_para_recoger'
                  ? 'Cotización aprobada · Listo para recoger'
                  : 'Cotización aprobada · En reparación'}
              {cotizacionAprobadaAt ? ` (${cotizacionAprobadaAt})` : ''}
            </span>
            <span className="font-body text-body-md">
              {stage === 'entregado'
                ? 'Gracias por confiar en Taller Motor Norte.'
                : stage === 'listo_para_recoger'
                  ? 'Tu vehículo completó todas las pruebas y te espera en Barrio Colombia.'
                  : 'El equipo ya está trabajando en tu carro. Te avisamos por WhatsApp al terminar.'}
            </span>
          </div>
        </div>
      )}
    </article>
  );
}
