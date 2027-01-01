import { colorFor } from '../../utils/format';

export interface GanttSegment {
  /** Index of the process, or null for idle time. */
  pid: number | null;
  start: number;
  end: number;
}

interface Props {
  segments: readonly GanttSegment[];
  names: readonly string[];
  /** The current time; a marker is drawn at the end of the chart. */
  time: number;
  /** The process that is running or has just been chosen. */
  running?: number | null;
}

const UNIT = 22; // pixels per time unit
const MIN_WIDTH = 30;

/** Gantt chart: one block per stretch of CPU time, with time marks below. It only draws what it is given. */
export function GanttChart({ segments, names, time, running = null }: Props) {
  if (segments.length === 0) {
    return <p className="rounded-md border border-dashed border-slate-300 px-3 py-4 text-center text-sm text-slate-500">Nothing has run yet (time {time})</p>;
  }
  return (
    <div className="overflow-x-auto pb-1 pl-3">
      <ol aria-label="Gantt chart" className="inline-flex min-w-full">
        {segments.map((seg, i) => {
          const len = seg.end - seg.start;
          const width = Math.max(MIN_WIDTH, len * UNIT);
          const name = seg.pid === null ? 'idle' : names[seg.pid];
          const isRunning = seg.pid !== null && seg.pid === running && i === segments.length - 1;
          return (
            <li key={i} aria-label={`${name} from ${seg.start} to ${seg.end}`} className="relative shrink-0 pb-6" style={{ width }}>
              <div
                className={`flex h-11 items-center justify-center border-r border-slate-50 text-sm font-medium ${seg.pid === null ? 'border border-dashed border-slate-300 bg-slate-100 text-slate-600' : 'text-white'} ${isRunning ? 'ring-2 ring-inset ring-slate-900' : ''}`}
                style={seg.pid === null ? undefined : { backgroundColor: colorFor(seg.pid) }}
              >
                {name}
              </div>
              <span className="absolute bottom-0 left-0 -translate-x-1/2 text-xs tabular-nums text-slate-600">{seg.start}</span>
              {i === segments.length - 1 && <span className="absolute bottom-0 right-0 translate-x-1/2 text-xs tabular-nums text-slate-600">{seg.end}</span>}
            </li>
          );
        })}
        <li aria-hidden="true" className="w-4 shrink-0" />
      </ol>
    </div>
  );
}
