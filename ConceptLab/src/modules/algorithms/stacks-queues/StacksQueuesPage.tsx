import { useMemo, useState } from 'react';
import { useExecution } from '../../../engine/execution';
import { AlgoLayout, AlgorithmPicker, ErrorBox, ExampleButtons, Field, QuickReference, Stat, Swatch, type RunView } from '../../../components/algo-ui/AlgoLayout';
import { ArrayStrip, type CellTone } from '../../../visualizers/arrays/ArrayStrip';
import { StackVisualizer } from '../../../visualizers/stacks/StackVisualizer';
import { QueueVisualizer } from '../../../visualizers/queues/QueueVisualizer';
import { fmt, plural } from '../../../utils/format';
import {
  ALGORITHMS, ALGORITHM_IDS, MAX_COMMANDS, commandWords, describeContainer, parseCommands, tokenize,
  traceContainer, traceInfixToPostfix, tracePostfixEval,
  type ContainerState, type InfixState, type PostfixState, type StackQueueId,
} from './solver';

const TEXT_LIMIT = 300;

const EXAMPLES: Record<StackQueueId, readonly { label: string; text: string }[]> = {
  stack: [
    { label: 'Push and pop', text: 'push 5, push 8, push 2, pop, pop, push 9' },
    { label: 'Peek', text: 'push 4, push 7, peek, pop, peek' },
    { label: 'Underflow', text: 'push 1, pop, pop, push 2' },
    { label: 'Reverses order', text: 'push 1, push 2, push 3, pop, pop, pop' },
  ],
  queue: [
    { label: 'Enqueue and dequeue', text: 'enqueue 5, enqueue 8, enqueue 2, dequeue, dequeue, enqueue 9' },
    { label: 'Front', text: 'enqueue 4, enqueue 7, front, dequeue, front' },
    { label: 'Underflow', text: 'enqueue 1, dequeue, dequeue, enqueue 2' },
    { label: 'Keeps order', text: 'enqueue 1, enqueue 2, enqueue 3, dequeue, dequeue, dequeue' },
  ],
  'infix-postfix': [
    { label: 'Precedence', text: '3 + 4 * 2' },
    { label: 'Brackets', text: '( 1 + 2 ) * 3' },
    { label: 'Left to right', text: 'a - b - c' },
    { label: 'Power', text: '2 ^ 3 ^ 2' },
    { label: 'Mixed', text: 'a + b * ( c - d ) / e' },
  ],
  'postfix-eval': [
    { label: 'Simple', text: '3 4 2 * +' },
    { label: 'Order matters', text: '8 2 -' },
    { label: 'Longer', text: '5 1 2 + 4 * + 3 -' },
    { label: 'Power', text: '2 3 2 ^ ^' },
    { label: 'Division by zero', text: '4 0 /' },
  ],
};

const FIELD: Record<StackQueueId, { label: string; hint: string; placeholder: string }> = {
  stack: { label: 'Commands', hint: `up to ${MAX_COMMANDS}, separated by commas`, placeholder: 'push 5, push 8, pop' },
  queue: { label: 'Commands', hint: `up to ${MAX_COMMANDS}, separated by commas`, placeholder: 'enqueue 5, enqueue 8, dequeue' },
  'infix-postfix': { label: 'Infix expression', hint: 'numbers or names, + - * / ^ and brackets', placeholder: '3 + 4 * 2' },
  'postfix-eval': { label: 'Postfix expression', hint: 'numbers and + - * / ^, separated by spaces', placeholder: '3 4 2 * +' },
};

type Run =
  | { id: 'stack'; trace: ReturnType<typeof traceContainer> }
  | { id: 'queue'; trace: ReturnType<typeof traceContainer> }
  | { id: 'infix-postfix'; trace: ReturnType<typeof traceInfixToPostfix> }
  | { id: 'postfix-eval'; trace: ReturnType<typeof tracePostfixEval> };

function makeRun(id: StackQueueId, text: string): { run: Run } | { error: string } {
  try {
    if (id === 'stack' || id === 'queue') {
      const commands = parseCommands(id, text);
      if (commands.length === 0) return { error: 'Enter at least one command' };
      return { run: { id, trace: traceContainer(id, commands) } };
    }
    const tokens = tokenize(text);
    return { run: id === 'infix-postfix' ? { id, trace: traceInfixToPostfix(tokens) } : { id, trace: tracePostfixEval(tokens) } };
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Invalid input' };
  }
}

function tokenTones(tokens: readonly string[], index: number | null, finished: boolean): Record<number, CellTone> {
  const tones: Record<number, CellTone> = {};
  tokens.forEach((_, i) => {
    tones[i] = finished || (index !== null && i < index) ? 'dim' : i === index ? 'active' : 'default';
  });
  return tones;
}

const Caption = ({ children }: { children: string }) => <h2 className="mb-1 text-sm font-medium text-slate-700">{children}</h2>;

export function StacksQueuesPage() {
  const [id, setId] = useState<StackQueueId>('stack');
  const [texts, setTexts] = useState<Record<StackQueueId, string>>(
    () => Object.fromEntries(ALGORITHM_IDS.map((k) => [k, EXAMPLES[k][0].text])) as Record<StackQueueId, string>,
  );
  const algo = ALGORITHMS[id];
  const text = texts[id];
  const made = useMemo(() => makeRun(id, text), [id, text]);
  const run = 'run' in made ? made.run : null;
  const total = run ? run.trace.steps.length : 0;
  const exec = useExecution(total);
  const step = run ? run.trace.steps[Math.min(exec.index, total - 1)] : null;
  const f = FIELD[id];

  let view: RunView | null = null;
  if (run && step) {
    const base = { code: algo.code, line: step.line, action: step.action, explanation: step.explanation, exec, total };
    if (run.id === 'stack' || run.id === 'queue') {
      const st = step.state as ContainerState;
      const cards = st.items.map((v) => ({ label: fmt(v) }));
      const gone = st.removed !== null ? { label: fmt(st.removed) } : null;
      view = {
        ...base,
        answer: describeContainer(run.id, run.trace.result),
        visual: (
          <div className="space-y-3">
            {run.id === 'stack' ? <StackVisualizer items={cards} popped={gone} minSlots={4} /> : <QueueVisualizer items={cards} removed={gone} />}
            {st.failed && <p role="status" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-1.5 text-sm text-rose-800">Underflow: the {run.id} is empty</p>}
          </div>
        ),
        legend: <><Swatch className="border-brand-hover bg-brand-700">{run.id === 'stack' ? 'top' : 'front'}</Swatch><Swatch className="border-brand-200 bg-brand-50">other items</Swatch></>,
        counters: (<>
          <Stat label="Commands run">{st.count} of {run.trace.steps.length - 2}</Stat>
          <Stat label="Size">{st.items.length}</Stat>
          <Stat label={run.id === 'stack' ? 'Top' : 'Front'}>{st.items.length === 0 ? '–' : fmt(run.id === 'stack' ? st.items[st.items.length - 1] : st.items[0])}</Stat>
          <Stat label="Underflows">{st.underflows}</Stat>
          <Stat label="Printed">{st.output.length === 0 ? '–' : st.output.join(', ')}</Stat>
        </>),
        complexity: `${algo.name}: time ${algo.time}, space ${algo.space}. Every command in this run took one step of work, however many items were stored.`,
      };
    } else if (run.id === 'infix-postfix') {
      const st = step.state as InfixState;
      const finished = st.status === 'done';
      view = {
        ...base,
        answer: `Postfix: ${run.trace.result.postfix.join(' ')}`,
        visual: (
          <div className="space-y-4">
            <div><Caption>Input, read left to right</Caption><ArrayStrip items={st.tokens} tones={tokenTones(st.tokens, st.index, finished)} label="Token" /></div>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-[auto_1fr]">
              <div><Caption>Operator stack</Caption><StackVisualizer items={st.stack.map((t) => ({ label: t }))} minSlots={3} label="Operator stack" /></div>
              <div className="min-w-0"><Caption>Output (postfix so far)</Caption><ArrayStrip items={st.output} tones={Object.fromEntries(st.output.map((_, i) => [i, 'done' as CellTone]))} label="Output" emptyText="Nothing output yet" /></div>
            </div>
          </div>
        ),
        legend: <><Swatch className="border-brand-hover bg-brand-700">token being handled</Swatch><Swatch className="border-brand-200 bg-brand-50">output</Swatch><Swatch className="border-slate-200 bg-slate-50">already read</Swatch></>,
        counters: (<>
          <Stat label="Token">{st.index === null ? '–' : `${st.index + 1} of ${st.tokens.length}`}</Stat>
          <Stat label="Stack size">{st.stack.length}</Stat>
          <Stat label="Output size">{st.output.length}</Stat>
          <Stat label="Status">{finished ? 'Done' : 'Converting'}</Stat>
        </>),
        complexity: `${algo.name}: time ${algo.time}, extra space ${algo.space}. This expression has ${plural(st.tokens.length, 'symbol')}; each one is pushed at most once and popped at most once.`,
      };
    } else {
      const st = step.state as PostfixState;
      const finished = st.status !== 'running';
      const r = run.trace.result;
      view = {
        ...base,
        answer: r.error ? `Cannot evaluate: ${r.error}` : `Value: ${fmt(r.value!)}`,
        visual: (
          <div className="space-y-4">
            <div><Caption>Input, read left to right</Caption><ArrayStrip items={st.tokens} tones={tokenTones(st.tokens, st.index, st.status === 'done')} label="Token" /></div>
            <div><Caption>Value stack</Caption><StackVisualizer items={st.stack.map((v) => ({ label: fmt(v) }))} minSlots={3} label="Value stack" /></div>
            {st.status === 'error' && <p role="status" className="rounded-md border border-rose-200 bg-rose-50 px-3 py-1.5 text-sm text-rose-800">{r.error}</p>}
          </div>
        ),
        legend: <><Swatch className="border-brand-hover bg-brand-700">token being handled</Swatch><Swatch className="border-slate-200 bg-slate-50">already read</Swatch></>,
        counters: (<>
          <Stat label="Token">{st.index === null ? '–' : `${st.index + 1} of ${st.tokens.length}`}</Stat>
          <Stat label="Stack depth">{st.stack.length}</Stat>
          <Stat label="Top">{st.stack.length === 0 ? '–' : fmt(st.stack[st.stack.length - 1])}</Stat>
          <Stat label="Status">{st.status === 'error' ? 'Stopped' : finished ? 'Done' : 'Evaluating'}</Stat>
        </>),
        complexity: `${algo.name}: time ${algo.time}, extra space ${algo.space}. This expression has ${plural(st.tokens.length, 'symbol')} and each is handled once.`,
      };
    }
  }

  const words = id === 'stack' || id === 'queue' ? commandWords(id) : null;
  return (
    <AlgoLayout
      title="Stacks and queues"
      intro="Two containers that differ in which end items leave from, and two classic uses of a stack: converting an expression to postfix and evaluating it."
      picker={<AlgorithmPicker ids={ALGORITHM_IDS} names={Object.fromEntries(ALGORITHM_IDS.map((k) => [k, ALGORITHMS[k].name])) as Record<StackQueueId, string>} value={id} onChange={setId} summary={algo.summary} />}
      reference={<QuickReference rule={algo.rule} shortcut={algo.shortcut} mistake={algo.mistake} />}
      inputs={<>
        <Field
          label={f.label}
          hint={f.hint}
          value={text}
          onChange={(v) => setTexts((p) => ({ ...p, [id]: v }))}
          maxLength={TEXT_LIMIT}
          placeholder={f.placeholder}
        />
        {words && <p className="text-xs text-slate-600">Commands: <code>{words.add} &lt;number&gt;</code>, <code>{words.remove}</code>, <code>{words.look}</code></p>}
        <ExampleButtons labels={EXAMPLES[id].map((e) => e.label)} onPick={(i) => setTexts((p) => ({ ...p, [id]: EXAMPLES[id][i].text }))} />
      </>}
      error={'error' in made ? <ErrorBox>{made.error}</ErrorBox> : null}
      run={view}
    />
  );
}
