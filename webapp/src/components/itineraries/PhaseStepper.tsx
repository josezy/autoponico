export type StepPhase = {
  id: string;
  name: string;
  state: 'upcoming' | 'current' | 'done';
  startDate: string | null;
  endDate: string | null;
};

function rangeLabel(phase: StepPhase): string {
  if (!phase.startDate) return '';
  if (!phase.endDate) return 'En curso';
  const start = phase.startDate.slice(8, 10).replace(/^0/, '');
  const end = phase.endDate.slice(8, 10).replace(/^0/, '');
  return phase.startDate.slice(0, 7) === phase.endDate.slice(0, 7) ? `${start}–${end}` : phase.name;
}

export function PhaseStepper({ phases }: { phases: StepPhase[] }) {
  return (
    <div className="overflow-x-auto pb-2">
      <ol className="flex min-w-max items-start gap-0 px-1">
        {phases.map((phase, index) => {
          const done = phase.state === 'done';
          const current = phase.state === 'current';
          return (
            <li key={phase.id} className="flex w-24 flex-col items-center text-center">
              <div className="flex w-full items-center">
                <span className={`h-0.5 flex-1 ${index === 0 ? 'bg-transparent' : done || current ? 'bg-leaf' : 'bg-[#e0e0e0]'}`} />
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold ${done ? 'border-forest bg-forest text-white' : current ? 'border-leaf bg-mist text-forest' : 'border-[#e0e0e0] bg-white text-[#9e9e9e]'}`}>
                  {done ? '✓' : current ? '🌱' : index + 1}
                </span>
                <span className={`h-0.5 flex-1 ${index === phases.length - 1 ? 'bg-transparent' : phase.state === 'done' ? 'bg-leaf' : 'bg-[#e0e0e0]'}`} />
              </div>
              <p className={`mt-2 text-xs font-bold leading-tight ${current || done ? 'text-forest' : 'text-[#757575]'}`}>{phase.name}</p>
              <p className="text-[10px] text-[#9e9e9e]">{rangeLabel(phase)}</p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
