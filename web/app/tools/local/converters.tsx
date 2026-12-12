import { ArrowLeftRight } from 'lucide-react';
import { colord, extend } from 'colord';
import names from 'colord/plugins/names';
import { useState } from 'react';
import { convertUnit, decimal, displayNumber, fail, parseBase, storageUnits, ToolProblem, unitGroups } from './core';
import type { UnitGroup } from './core';
import type { Message } from './i18n';
import { CopyButton, Feedback, Results, Select, TextField } from './workspace';
import type { ToolProps } from './workspace';

const unitDefaults: Record<UnitGroup | 'storage', readonly [string, string]> = {
  length: ['km', 'm'], area: ['m²', 'cm²'], mass: ['kg', 'g'], temperature: ['°C', '°F'],
  volume: ['L', 'mL'], speed: ['km/h', 'm/s'], duration: ['h', 'min'], pressure: ['bar', 'kPa'],
  energy: ['kWh', 'J'], angle: ['°', 'rad'], storage: ['GB', 'MiB'],
};
const categories = Object.keys(unitGroups) as UnitGroup[];

export function Units({ t, storage = false }: ToolProps & { storage?: boolean }) {
  const [category, setCategory] = useState<UnitGroup>('length');
  const group = storage ? 'storage' : category;
  const units = Object.keys(storage ? storageUnits : unitGroups[category]);
  const options = units.map((unit) => [unit, unit] as const);
  const [pair, setPair] = useState(unitDefaults[group]);
  const [value, setValue] = useState(storage ? '1' : '2.5');
  const [from, to] = pair;
  let computed: string | undefined;
  let error: Message | undefined;
  let otherUnits: [string, string][] = [];

  if (value.trim()) {
    try {
      const number = decimal(value);
      if (storage && number < 0) fail('range');
      computed = displayNumber(convertUnit(group, from, to, number));
      otherUnits = units.filter((unit) => unit !== to && unit !== from).flatMap((unit) => {
        const converted = convertUnit(group, from, unit, number);
        return Number.isFinite(converted) ? [[unit, displayNumber(converted)]] : [];
      });
    } catch (cause) {
      error = cause instanceof ToolProblem ? cause.code : 'failed';
    }
  }

  function exchange() {
    if (computed !== undefined) setValue(computed);
    setPair([to, from]);
  }

  return <section className="xlocal-panel" aria-label={t(storage ? 'storageConversion' : 'conversion')}>
    {storage
      ? <p className="xlocal-muted">{t('storageFactors')}</p>
      : <Select label={t('category')} value={category} options={categories.map((key) => [key, t(key)])} onChange={(next) => {
        setCategory(next);
        setPair(unitDefaults[next]);
      }} />}
    <div className="xlocal-converter">
      <div className="xlocal-stack">
        <Select label={t('from')} value={from} options={options} onChange={(unit) => setPair([unit, to])} />
        <TextField label={t('value')} inputMode="decimal" value={value} onChange={(event) => setValue(event.target.value)} autoComplete="off" />
      </div>
      <button className="xlocal-button xlocal-icon xlocal-swap" type="button" onClick={exchange} aria-label={t('swap')}>
        <ArrowLeftRight aria-hidden="true" />
      </button>
      <div className="xlocal-stack">
        <Select label={t('to')} value={to} options={options} onChange={(unit) => setPair([from, unit])} />
        <TextField label={t('result')} className="xlocal-converted" readOnly value={computed ?? ''} />
      </div>
    </div>
    <div className="xlocal-bar">
      <span className="xlocal-muted">
        {group === 'temperature' ? t('temperatureOffset') : `1 ${from} = ${displayNumber(convertUnit(group, from, to, 1))} ${to}`}
      </span>
      <CopyButton t={t} value={computed} />
    </div>
    <Feedback t={t} error={error} />
    {otherUnits.length > 0 && <details className="xlocal-details" open>
      <summary>{t('otherUnits')}</summary>
      <Results rows={otherUnits} t={t} />
    </details>}
  </section>;
}

const baseNumbers = Array.from({ length: 35 }, (_, index) => String(index + 2));
const commonBases = { 2: 'binary', 8: 'octal', 10: 'decimal', 16: 'hex' } as const;
const commonBaseIds = ['2', '8', '10', '16'] as const;

export function Bases({ t }: ToolProps) {
  const [from, setFrom] = useState('10');
  const [target, setTarget] = useState('16');
  const [value, setValue] = useState('');
  const label = (base: string) => {
    const key = commonBases[Number(base) as keyof typeof commonBases];
    return key ? `${base} · ${t(key)}` : base;
  };
  const options = baseNumbers.map((base) => [base, label(base)] as const);
  let rows: [string, string][] = [];
  let error: Message | undefined;

  if (value.trim()) {
    try {
      const parsed = parseBase(value, Number(from));
      rows = [...new Set([target, ...commonBaseIds])].map((base) => [label(base), parsed.toString(Number(base)).toUpperCase()]);
    } catch (cause) {
      error = cause instanceof ToolProblem ? cause.code : 'failed';
    }
  }

  return <section className="xlocal-panel" aria-label={t('conversion')}>
    <div className="xlocal-fields">
      <Select label={t('base')} value={from} options={options} onChange={setFrom} />
      <Select label={t('targetBase')} value={target} options={options} onChange={setTarget} />
    </div>
    <TextField label={t('value')} value={value} spellCheck={false} autoComplete="off" onChange={(event) => setValue(event.target.value)} />
    <Feedback t={t} error={error} />
    {rows.length > 0 && <Results rows={rows} t={t} />}
  </section>;
}

extend([names]);

export function colorFormats(value: string) {
  const input = value.trim();
  const hsv = /^hsva?\(\s*([+-]?[\d.]+)(?:deg)?[ ,]+([\d.]+)%[ ,]+([\d.]+)%(?:\s*[,/]\s*([\d.]+)(%)?)?\s*\)$/i.exec(input);
  const color = hsv ? colord({
    h: decimal(hsv[1]), s: decimal(hsv[2]), v: decimal(hsv[3]),
    a: hsv[4] === undefined ? 1 : decimal(hsv[4]) / (hsv[5] ? 100 : 1),
  }) : colord(input);
  if (!color.isValid()) fail();
  const { h, s, v, a } = color.toHsv();
  return {
    HEX: color.toHex().toUpperCase(),
    'RGB / RGBA': color.toRgbString(),
    'HSL / HSLA': color.toHslString(),
    'HSV / HSVA': a === 1 ? `hsv(${h}, ${s}%, ${v}%)` : `hsva(${h}, ${s}%, ${v}%, ${a})`,
  };
}

export function Colors({ t }: ToolProps) {
  const [value, setValue] = useState('#2563EB');
  let result: ReturnType<typeof colorFormats> | undefined;
  let error: Message | undefined;
  if (value.trim()) {
    try {
      result = colorFormats(value);
    } catch (cause) {
      error = cause instanceof ToolProblem ? cause.code : 'failed';
    }
  }
  const swatch = result?.HEX;

  return <section className="xlocal-panel" aria-label={t('conversion')}>
    <div className="xlocal-secret">
      <TextField label={t('color')} value={value} maxLength={256} spellCheck={false} autoComplete="off"
        onChange={(event) => setValue(event.target.value)} />
      <input type="color" aria-label={t('colorPicker')} value={swatch?.slice(0, 7) ?? '#2563eb'} onChange={(event) => {
        const alpha = swatch?.slice(7) ?? '';
        setValue(event.target.value + alpha);
      }} />
    </div>
    <Feedback t={t} error={error} />
    {result && <>
      <div className="xlocal-swatch" aria-hidden="true"><span style={{ backgroundColor: swatch }} /></div>
      <Results rows={Object.entries(result)} t={t} />
    </>}
  </section>;
}
