import { CUSTOMER_VISIBLE_STAGES, RepairStage, STAGE_LABELS } from '@/lib/schemas';

interface ProgressStepperProps {
  currentStage: RepairStage;
}

export function ProgressStepper({ currentStage }: ProgressStepperProps) {
  const currentStepNumber = STAGE_LABELS[currentStage].step;
  const allDone = currentStage === 'listo_para_recoger' || currentStage === 'entregado';

  return (
    <div className="flex flex-col gap-gutter-sm" aria-label="Progreso de reparación en 5 pasos">
      <div className="grid grid-cols-5 gap-1 items-start">
        {CUSTOMER_VISIBLE_STAGES.map((stageKey) => {
          const meta = STAGE_LABELS[stageKey];
          const isCompleted = meta.step < currentStepNumber || allDone;
          const isCurrent = meta.step === currentStepNumber && !allDone;

          return (
            <div
              key={stageKey}
              className="min-w-0 flex flex-col items-center gap-1.5 text-center"
            >
              {isCompleted ? (
                <span className="w-8 h-8 rounded-full bg-success text-on-success flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    check
                  </span>
                </span>
              ) : isCurrent ? (
                <span className="w-8 h-8 rounded-full bg-primary text-on-primary ring-4 ring-primary-container flex items-center justify-center font-mono text-mono-sm tabular-nums shrink-0">
                  {meta.step}
                </span>
              ) : (
                <span className="w-8 h-8 rounded-full bg-light-surface-container text-light-on-surface-variant flex items-center justify-center font-mono text-mono-sm tabular-nums shrink-0">
                  {meta.step}
                </span>
              )}

              <span
                className={`font-label text-label-sm leading-tight ${
                  isCompleted || isCurrent
                    ? 'text-light-on-surface'
                    : 'text-light-on-surface-variant'
                }`}
              >
                {meta.shortLabel}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
