import { Check, Copy } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react';
import type { Preset } from '../../content/types';
import { ToolProblem } from './core';
import type { Message, Translate } from './i18n';

export type ToolProps = { t: Translate; lang: string };
/** Calculate tools also get their registry id (for track()) and a variant-page preset (see presets.ts). */
export type CalcProps = ToolProps & { id: string; preset?: Preset };

export function useAction<T = string>() {
  const version = useRef(0);
  const [result, setResult] = useState<T>();
  const [error, setError] = useState<Message>();
  const [pending, setPending] = useState(false);

  function reset() {
    version.current++;
    setResult(undefined);
    setError(undefined);
    setPending(false);
  }

  async function run(operation: () => T | Promise<T>) {
    const request = ++version.current;
    setResult(undefined);
    setError(undefined);
    setPending(true);
    try {
      const value = await operation();
      if (request === version.current) setResult(value);
    } catch (cause) {
      if (request === version.current) setError(cause instanceof ToolProblem ? cause.code : 'failed');
    } finally {
      if (request === version.current) setPending(false);
    }
  }

  return { result, error, pending, reset, run };
}

export function submit(event: FormEvent<HTMLFormElement>, action: () => void) {
  event.preventDefault();
  action();
}

function Field({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return <div className="xlocal-field"><label htmlFor={id}>{label}</label>{children(id)}</div>;
}

export function TextField({ label, ...input }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return <Field label={label}>{(id) => <input {...input} id={id} />}</Field>;
}

export function TextArea({ label, ...input }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  return <Field label={label}>{(id) => <textarea {...input} id={id} />}</Field>;
}

export function Select<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
}) {
  return <Field label={label}>{(id) =>
    <select id={id} value={value} onChange={(event) => onChange(event.target.value as T)}>
      {options.map(([key, title]) => <option key={key} value={key}>{title}</option>)}
    </select>
  }</Field>;
}

export function Choice<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
}) {
  const name = useId();
  return <fieldset className="xlocal-choices">
    <legend className="xlocal-sr">{label}</legend>
    {options.map(([key, title]) => <label key={key}>
      <input type="radio" name={name} value={key} checked={value === key} onChange={() => onChange(key)} />
      <span>{title}</span>
    </label>)}
  </fieldset>;
}

export function Checkbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return <label className="xlocal-check">
    <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
    {label}
  </label>;
}

export function CopyButton({ value, t, label, onCopy }: { value: string | undefined; t: Translate; label?: string; onCopy?: () => void }) {
  const [status, setStatus] = useState<'copied' | 'copyError'>();
  const revision = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    setStatus(undefined);
    return () => {
      revision.current++;
      clearTimeout(timer.current);
    };
  }, [value]);

  async function copy() {
    if (value === undefined) return;
    const request = ++revision.current;
    let feedback: 'copied' | 'copyError';
    try {
      await navigator.clipboard.writeText(value);
      feedback = 'copied';
      onCopy?.();
    } catch {
      feedback = 'copyError';
    }
    if (request !== revision.current) return;
    setStatus(feedback);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus(undefined), 2400);
  }

  return <>
    <button type="button" className="xlocal-button" disabled={value === undefined} onClick={copy} aria-label={label}>
      {status === 'copied' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      {t(status === 'copied' ? 'copied' : 'copy')}
    </button>
    <span role="status" className={status === 'copyError' ? 'xlocal-error' : 'xlocal-sr'}>
      {status && t(status)}
    </span>
  </>;
}

export function Feedback({ t, error, pending }: { t: Translate; error?: Message; pending?: boolean }) {
  return <>
    {error && <p className="xlocal-error" role="alert">{t(error)}</p>}
    {pending && <p className="xlocal-muted" role="status">{t('working')}</p>}
  </>;
}

export function RunButton({ label, pending }: { label: string; pending?: boolean }) {
  return <button className="xlocal-button xlocal-primary" disabled={pending}>{label}</button>;
}

export function Output({ value, t, label, masked, actions }: {
  value: string | undefined;
  t: Translate;
  label?: string;
  masked?: string;
  actions?: ReactNode;
}) {
  const id = useId();
  return <div className="xlocal-output">
    <div className="xlocal-bar">
      <label htmlFor={id} className="xlocal-label">{label ?? t('result')}</label>
      <div className="xlocal-actions"><CopyButton t={t} value={value} />{actions}</div>
    </div>
    <textarea id={id} readOnly value={masked ?? value ?? ''} spellCheck={false} dir="auto" />
  </div>;
}

export function Results({ rows, t, onCopy }: { rows: readonly (readonly [string, string])[]; t: Translate; onCopy?: () => void }) {
  return <dl className="xlocal-results">
    {rows.map(([label, value]) => <div key={label} className="xlocal-result-row">
      <dt>{label}</dt>
      <dd><code>{value}</code><CopyButton t={t} value={value} label={`${t('copy')} ${label}`} onCopy={onCopy} /></dd>
    </div>)}
  </dl>;
}
