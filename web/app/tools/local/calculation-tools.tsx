import { Delete } from 'lucide-react';
import { useEffect, useState } from 'react';
import { validate, v1, v3, v4, v5, v6, v7 } from 'uuid';
import { calculate } from './calculator';
import { calendarDate, dateTime, DAY, decimal, displayNumber, fail, integer, percentage, randomIntegers, shiftDate, timestampDate, workdaysBetween } from './core';
import { track } from '../../track';
import { locale } from './i18n';
import type { Message } from './i18n';
import { choose } from './presets';
import { Checkbox, Choice, CopyButton, Feedback, Output, Results, RunButton, Select, TextField, submit, useAction } from './workspace';
import type { CalcProps, ToolProps } from './workspace';

const keypad = ['AC', '±', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', '.', '⌫', '='];

type Calculation = { expression: string; value: number };

export function Calculator({ t }: ToolProps) {
  const [expression, setExpression] = useState('');
  const [history, setHistory] = useState<Calculation[]>([]);
  const action = useAction<Calculation>();
  const last = action.result;

  useEffect(() => {
    if (last) setHistory((past) => [last, ...past].slice(0, 10));
  }, [last]);

  function edit(value: string) {
    setExpression(value);
    action.reset();
  }

  function press(key: string) {
    if (key === 'AC') return edit('');
    if (key === '⌫') return edit(expression.slice(0, -1));
    const previous = last ? String(last.value) : expression;
    if (key === '±') {
      if (!previous) return edit('−');
      const negative = /^−\((.*)\)$/.exec(previous);
      return edit(negative ? negative[1] : `−(${previous})`);
    }
    if (key === '%') return edit(previous && !previous.endsWith('%') ? previous + '%' : previous);
    const beforeKey = previous.endsWith('%') ? `(${previous})` : previous;
    edit(last && /^[\d.]$/.test(key) ? key : beforeKey + key);
  }

  const formatted = last && displayNumber(last.value);
  return <div className="xlocal-calculator">
    <form noValidate className="xlocal-panel" onSubmit={(event) => submit(event, () => {
      void action.run(async () => ({ expression, value: await calculate(expression) }));
    })}>
      <div className="xlocal-display">
        <TextField label={t('expression')} value={expression} placeholder="128 × 7.5" maxLength={512} spellCheck={false}
          autoComplete="off" onChange={(event) => edit(event.target.value)} />
        <output aria-label={t('result')}>{formatted ?? '—'}</output>
      </div>
      <div className="xlocal-keypad">
        {keypad.map((key) => key === '='
          ? <button key={key} className="xlocal-button xlocal-primary" disabled={action.pending} aria-label={t('calculate')}>=</button>
          : <button key={key} type="button" className="xlocal-button" onClick={() => press(key)} aria-label={
            key === 'AC' ? t('clear') : key === '⌫' ? t('backspace') : undefined}>
            {key === '⌫' ? <Delete aria-hidden="true" /> : key}
          </button>)}
      </div>
      <Feedback t={t} error={action.error} pending={action.pending} />
      {formatted !== undefined && <div className="xlocal-actions"><CopyButton t={t} value={formatted} /></div>}
    </form>
    <section className="xlocal-panel xlocal-history" aria-label={t('calculationHistory')}>
      <div className="xlocal-bar">
        <strong>{t('calculationHistory')}</strong>
        {history.length > 0 && <button type="button" className="xlocal-button" onClick={() => setHistory([])}>{t('clear')}</button>}
      </div>
      {history.length
        ? <ol>{history.map((record, index) => <li key={index}>
          <button type="button" className="xlocal-history-item" onClick={() => edit(record.expression)}>
            <code>{record.expression}</code><strong>{displayNumber(record.value)}</strong>
          </button>
        </li>)}</ol>
        : <p className="xlocal-muted">{t('emptyHistory')}</p>}
    </section>
  </div>;
}

const periods = ['days', 'weeks', 'months', 'years'] as const;
type Period = (typeof periods)[number];
const dateModes = ['dateDifference', 'dateShift'] as const;

export function DateCalculator({ t, id, preset }: CalcProps) {
  const [mode, setMode] = useState<(typeof dateModes)[number]>(choose(preset?.mode, dateModes) ?? 'dateDifference');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [offset, setOffset] = useState('1');
  const [period, setPeriod] = useState<Period>(choose(preset?.period, periods) ?? 'days');
  const action = useAction<readonly (readonly [Message, string])[]>();
  const shift = mode === 'dateShift';
  const format = shift ? 'shift' : 'difference';

  function process() {
    void action.run(() => {
      const rows = dates();
      track('tool_success', { tool: id, format });
      return rows;
    });
  }

  function dates(): readonly (readonly [Message, string])[] {
    if (shift) return [['dateOnly', shiftDate(start, integer(offset, -4_000_000, 4_000_000), period)]];
    const startDay = calendarDate(start);
    const endDay = calendarDate(end);
    const days = (endDay.getTime() - startDay.getTime()) / DAY;
    return [['days', String(days)], ['weeks', displayNumber(days / 7)], ['workdays', String(workdaysBetween(startDay, endDay))]];
  }

  return <form noValidate className="xlocal-panel" onChange={action.reset} onSubmit={(event) => submit(event, process)}>
    <Choice label={t('mode')} value={mode} options={[[ 'dateDifference', t('dateDifference') ], [ 'dateShift', t('dateShift') ]]} onChange={setMode} />
    <div className="xlocal-fields">
      <TextField label={t('startDate')} type="date" required value={start} onChange={(event) => setStart(event.target.value)} />
      {!shift && <TextField label={t('endDate')} type="date" required value={end} onChange={(event) => setEnd(event.target.value)} />}
      {shift && <>
        <TextField label={t('changeBy')} inputMode="numeric" value={offset} onChange={(event) => setOffset(event.target.value)} />
        <Select label={t('unit')} value={period} options={periods.map((unit) => [unit, t(unit)])} onChange={setPeriod} />
      </>}
    </div>
    {!shift && <p className="xlocal-muted">{t('workdayRule')}</p>}
    <div className="xlocal-actions"><RunButton label={t('calculate')} /></div>
    <Feedback t={t} error={action.error} />
    {action.result && <Results t={t} rows={action.result.map(([label, value]) => [t(label), value])}
      onCopy={() => track('copy', { tool: id, format })} />}
  </form>;
}

type TimestampUnit = 'auto' | 's' | 'ms';
type TimeZone = 'local' | 'utc';
const shownZones = ['Asia/Shanghai', 'Asia/Tokyo', 'Europe/London', 'America/New_York'] as const;
const extraZoneOptions = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
const referenceZones = [...new Set([...extraZoneOptions, ...shownZones, 'Europe/Paris', 'America/Los_Angeles'])].sort()
  .filter((zone) => !shownZones.some((shown) => shown === zone)).map((zone) => [zone, zone] as const);

function zoneTime(date: Date, lang: string, timeZone?: string) {
  return Intl.DateTimeFormat(locale(lang), {
    timeZone, year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
    second: '2-digit', fractionalSecondDigits: 3, timeZoneName: 'longOffset', hourCycle: 'h23',
  }).format(date);
}

function dateTimeInput(date: Date, zone: TimeZone) {
  const time = zone === 'utc' ? date : new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return time.toISOString().slice(0, 23);
}

export function Timestamp({ t, lang }: ToolProps) {
  const [mode, setMode] = useState<'timestampToDate' | 'dateToTimestamp'>('timestampToDate');
  const [timestamp, setTimestamp] = useState('');
  const [time, setTime] = useState('');
  const [unit, setUnit] = useState<TimestampUnit>('auto');
  const [zone, setZone] = useState<TimeZone>('local');
  const [referenceZone, setReferenceZone] = useState('');
  const action = useAction<Date>();
  const fromTimestamp = mode === 'timestampToDate';

  function now() {
    const current = new Date();
    if (fromTimestamp) setTimestamp(String(unit === 's' ? current.getTime() / 1000 : current.getTime()));
    else setTime(dateTimeInput(current, zone));
    void action.run(() => current);
  }

  function process() {
    void action.run(() => fromTimestamp ? timestampDate(timestamp, unit) : dateTime(time, zone));
  }

  const result = action.result;
  return <form noValidate className="xlocal-panel" onChange={action.reset} onSubmit={(event) => submit(event, process)}>
    <Choice label={t('mode')} value={mode} options={[[ 'timestampToDate', t('timestampToDate') ], [ 'dateToTimestamp', t('dateToTimestamp') ]]} onChange={setMode} />
    <div className="xlocal-fields">
      {fromTimestamp ? <>
        <TextField label={t('timestamp')} inputMode="decimal" value={timestamp} placeholder="1735689600" onChange={(event) => setTimestamp(event.target.value)} />
        <Select label={t('unit')} value={unit} options={[[ 'auto', t('auto') ], [ 's', t('seconds') ], [ 'ms', t('milliseconds') ]]} onChange={setUnit} />
      </> : <>
        <TextField label={t('dateTime')} type="datetime-local" step="0.001" required value={time} onChange={(event) => setTime(event.target.value)} />
        <Select label={t('zone')} value={zone} options={[[ 'local', t('local') ], [ 'utc', 'UTC' ]]} onChange={setZone} />
      </>}
    </div>
    <div className="xlocal-actions">
      <RunButton label={t('convert')} />
      <button type="button" className="xlocal-button" onClick={now}>{t('now')}</button>
    </div>
    <Feedback t={t} error={action.error} />
    {result && <>
      <Results t={t} rows={[
        ['ISO 8601 (UTC)', result.toISOString()],
        [t('local'), zoneTime(result, lang)],
        [t('seconds'), String(result.getTime() / 1000)],
        [t('milliseconds'), String(result.getTime())],
      ]} />
      <details className="xlocal-details" open onChange={(event) => event.stopPropagation()}>
        <summary>{t('timeZones')}</summary>
        <Select label={t('additionalTimeZone')} value={referenceZone}
          options={[[ '', t('selectTimeZone') ], ...referenceZones]} onChange={setReferenceZone} />
        <Results t={t} rows={[...shownZones, ...(referenceZone ? [referenceZone] : [])].map((zone) => [zone, zoneTime(result, lang, zone)])} />
      </details>
    </>}
  </form>;
}

const percentModes = {
  of: ['percentOf', 'percentage', 'value'],
  ratio: ['percentRatio', 'part', 'whole'],
  change: ['percentChange', 'initial', 'final'],
  increase: ['percentIncrease', 'initial', 'percentage'],
  decrease: ['percentDecrease', 'initial', 'percentage'],
} as const;
const percentModeIds = Object.keys(percentModes) as (keyof typeof percentModes)[];

export function Percent({ t, id, preset }: CalcProps) {
  const [mode, setMode] = useState<keyof typeof percentModes>(choose(preset?.mode, percentModeIds) ?? 'of');
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const action = useAction();
  const [, firstLabel, secondLabel] = percentModes[mode];

  function process() {
    void action.run(() => {
      const result = displayNumber(percentage(mode, decimal(first), decimal(second)));
      track('tool_success', { tool: id, format: mode });
      return mode === 'change' || mode === 'ratio' ? `${result}%` : result;
    });
  }

  return <form noValidate className="xlocal-panel" onChange={action.reset} onSubmit={(event) => submit(event, process)}>
    <Select label={t('mode')} value={mode} options={Object.entries(percentModes).map(([key, [label]]) =>
      [key as keyof typeof percentModes, t(label)])} onChange={(next) => {
      setMode(next);
      setFirst('');
      setSecond('');
    }} />
    <div className="xlocal-fields">
      <TextField label={t(firstLabel)} inputMode="decimal" value={first} onChange={(event) => setFirst(event.target.value)} />
      <TextField label={t(secondLabel)} inputMode="decimal" value={second} onChange={(event) => setSecond(event.target.value)} />
    </div>
    <div className="xlocal-actions"><RunButton label={t('calculate')} /></div>
    <Feedback t={t} error={action.error} />
    {action.result !== undefined && <Results t={t} rows={[[t('result'), action.result]]}
      onCopy={() => track('copy', { tool: id, format: mode })} />}
  </form>;
}

export function Random({ t }: ToolProps) {
  const [min, setMin] = useState('1');
  const [max, setMax] = useState('100');
  const [count, setCount] = useState('1');
  const [unique, setUnique] = useState(false);
  const action = useAction();

  return <form noValidate className="xlocal-panel" onChange={action.reset} onSubmit={(event) => submit(event, () => {
    void action.run(() => randomIntegers(integer(min), integer(max), integer(count, 1, 1000), unique).join('\n'));
  })}>
    <div className="xlocal-fields">
      <TextField label={t('minimum')} inputMode="numeric" value={min} onChange={(event) => setMin(event.target.value)} />
      <TextField label={t('maximum')} inputMode="numeric" value={max} onChange={(event) => setMax(event.target.value)} />
      <TextField label={t('count')} type="number" min={1} max={1000} value={count} onChange={(event) => setCount(event.target.value)} />
    </div>
    <Checkbox label={t('unique')} checked={unique} onChange={setUnique} />
    <div className="xlocal-actions"><RunButton label={t('generate')} /></div>
    <Feedback t={t} error={action.error} />
    <Output t={t} value={action.result} />
  </form>;
}

const uuidVersions = {
  v1: 'uuidV1', v3: 'uuidV3', v4: 'uuidV4', v5: 'uuidV5', v6: 'uuidV6', v7: 'uuidV7',
} as const;

export function UuidTool({ t }: ToolProps) {
  const [version, setVersion] = useState<keyof typeof uuidVersions>('v4');
  const [count, setCount] = useState('1');
  const [name, setName] = useState('');
  const [namespace, setNamespace] = useState(v5.DNS);
  const [upper, setUpper] = useState(false);
  const action = useAction();
  const named = version === 'v3' || version === 'v5';

  function generate() {
    void action.run(() => {
      if (named) {
        const ns = namespace.trim();
        if (!validate(ns) || !name || name.length > 4096) fail();
        const result = version === 'v3' ? v3(name, ns) : v5(name, ns);
        return upper ? result.toUpperCase() : result;
      }
      const generators: Record<"v1" | "v4" | "v6" | "v7", () => string> = { v1, v4, v6, v7 };
      const generateOne: () => string = generators[version];
      return Array.from({ length: integer(count, 1, 1000) }, () => {
        const result = generateOne();
        return upper ? result.toUpperCase() : result;
      }).join('\n');
    });
  }

  return <form noValidate className="xlocal-panel" onChange={action.reset} onSubmit={(event) => submit(event, generate)}>
    <div className="xlocal-fields">
      <Select label={t('version')} value={version} options={Object.entries(uuidVersions).map(([key, label]) =>
        [key as keyof typeof uuidVersions, t(label)])} onChange={setVersion} />
      {!named && <TextField label={t('count')} type="number" min={1} max={1000} value={count} onChange={(event) => setCount(event.target.value)} />}
    </div>
    {named && <div className="xlocal-fields">
      <TextField label={t('name')} value={name} maxLength={4096} required onChange={(event) => setName(event.target.value)} />
      <TextField label={t('namespace')} value={namespace} maxLength={64} spellCheck={false} required onChange={(event) => setNamespace(event.target.value)} />
    </div>}
    <Checkbox label={t('uppercase')} checked={upper} onChange={setUpper} />
    <div className="xlocal-actions"><RunButton label={t('generate')} /></div>
    <Feedback t={t} error={action.error} />
    <Output t={t} value={action.result} />
  </form>;
}
