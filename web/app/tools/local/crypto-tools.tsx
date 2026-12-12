import { Download, Eye, EyeOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fail, integer, passwordAlphabets, passwordEntropy, passwords } from './core';
import { aesText, base64ConvertText, decodeBase64File, digest, encodeBase64File, MAX_BASE64_FILE, MAX_ENCODED, shaAlgorithms, signHmac, urlText, verifyHmac } from './crypto';
import type { Base64Format, DigestFormat, HashAlgorithm, ShaAlgorithm } from './crypto';
import type { Translate } from './i18n';
import { Checkbox, Choice, Feedback, Output, RunButton, Select, TextArea, TextField, submit, useAction } from './workspace';
import type { ToolProps } from './workspace';

const groups = Object.keys(passwordAlphabets) as (keyof typeof passwordAlphabets)[];
const encodingFormats = [['base64', 'Base64'], ['base64url', 'Base64URL']] as const;
const formats = [['hex', 'HEX'], ...encodingFormats] as const;
const base64Formats = [...encodingFormats, ['dataUrl', 'Data URL (Base64)']] as const;

function Visibility({ t, visible, onToggle }: { t: Translate; visible: boolean; onToggle: () => void }) {
  return <button type="button" className="xlocal-button xlocal-icon" aria-label={t(visible ? 'hide' : 'show')} onClick={onToggle}>
    {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
  </button>;
}

export function Password({ t }: ToolProps) {
  const [length, setLength] = useState('16');
  const [count, setCount] = useState('1');
  const [enabled, setEnabled] = useState(groups);
  const [omit, setOmit] = useState(false);
  const [visible, setVisible] = useState(false);
  const action = useAction<{ values: string[]; entropy: number }>();
  const { run } = action;

  function generate() {
    setVisible(false);
    void run(() => {
      const size = integer(length, 4, 256);
      const selected = enabled.map((key) => passwordAlphabets[key]);
      const values = passwords(size, integer(count, 1, 100), selected, omit);
      return { values, entropy: passwordEntropy(size, selected, omit) };
    });
  }

  useEffect(() => {
    void run(() => {
      const selected = Object.values(passwordAlphabets);
      return { values: passwords(16, 1, selected, false), entropy: passwordEntropy(16, selected, false) };
    });
  }, []);

  const values = action.result?.values;
  const entropy = action.result?.entropy;
  const masked = visible ? undefined : values?.map((value) => '•'.repeat(value.length)).join('\n');
  const sliderLength = Number(length);
  const strength = entropy === undefined ? undefined : entropy >= 80 ? 'strong' : entropy >= 50 ? 'moderate' : 'weak';

  return <form noValidate className="xlocal-panel" onSubmit={(event) => submit(event, generate)}>
    <Output t={t} value={values?.join('\n')} masked={masked} actions={values && <Visibility t={t} visible={visible} onToggle={() => setVisible(!visible)} />} />
    {strength && <div className="xlocal-strength">
      <span>{t('strength')} · {t(strength)}</span>
      <meter min={0} max={128} value={Math.min(128, entropy ?? 0)} aria-label={t('strength')} />
    </div>}
    <div className="xlocal-fields">
      <TextField label={t('passwordLength')} type="number" min={4} max={256} value={length} onChange={(event) => setLength(event.target.value)} />
      <TextField label={t('count')} type="number" min={1} max={100} value={count} onChange={(event) => setCount(event.target.value)} />
    </div>
    <input className="xlocal-slider" aria-label={t('passwordLengthSlider')} type="range" min={4} max={256}
      value={Number.isFinite(sliderLength) ? Math.min(256, Math.max(4, sliderLength)) : 16} onChange={(event) => setLength(event.target.value)} />
    <fieldset className="xlocal-sets">
      <legend>{t('characterSets')}</legend>
      <div className="xlocal-fields">
        {groups.map((key) => <Checkbox key={key} label={t(key)} checked={enabled.includes(key)} onChange={(checked) => {
          setEnabled(checked ? [...enabled, key] : enabled.filter((item) => item !== key));
        }} />)}
      </div>
    </fieldset>
    <Checkbox label={t('omitAmbiguous')} checked={omit} onChange={setOmit} />
    <Feedback t={t} error={action.error} pending={action.pending} />
    <div className="xlocal-actions xlocal-distribute"><span className="xlocal-muted">{t('localOnly')}</span><RunButton label={t('regenerate')} /></div>
  </form>;
}

export function Encoding({ t, kind }: ToolProps & { kind: 'url' | 'aes' }) {
  const aes = kind === 'aes';
  const [decode, setDecode] = useState(false);
  const [value, setValue] = useState('');
  const [secret, setSecret] = useState('');
  const [visible, setVisible] = useState(false);
  const [urlFormat, setUrlFormat] = useState<'component' | 'fullUrl' | 'formValue'>('component');
  const action = useAction();
  const forward = t(aes ? 'encrypt' : 'encode');
  const reverse = t(aes ? 'decrypt' : 'decode');

  function process() {
    void action.run(() => {
      return aes ? aesText(value, secret, decode) : urlText(value, decode, urlFormat);
    });
  }

  return <form noValidate className="xlocal-panel" onChange={action.reset} onSubmit={(event) => submit(event, process)}>
    <div className="xlocal-bar">
      <Choice label={t('mode')} value={decode ? 'reverse' : 'forward'} options={[[ 'forward', forward ], [ 'reverse', reverse ]]}
        onChange={(mode) => { setDecode(mode === 'reverse'); setVisible(false); }} />
      {aes && <span className="xlocal-muted">AES-256-GCM</span>}
      {kind === 'url' && <Select label={t('format')} value={urlFormat} options={[[ 'component', t('component') ], [ 'fullUrl', t('fullUrl') ], [ 'formValue', t('formValue') ]]} onChange={setUrlFormat} />}
    </div>
    {aes && <div className="xlocal-secret">
      <TextField label={t('passphrase')} type={visible ? 'text' : 'password'} value={secret} maxLength={4096} autoComplete="off"
        onChange={(event) => setSecret(event.target.value)} />
      <Visibility t={t} visible={visible} onToggle={() => setVisible(!visible)} />
    </div>}
    <div className="xlocal-split">
      <TextArea label={t(aes ? (decode ? 'ciphertext' : 'plaintext') : (decode ? 'encodedText' : 'sourceText'))}
        value={value} spellCheck={false} dir="auto" onChange={(event) => setValue(event.target.value)} />
      <Output t={t} label={aes ? t(decode ? 'plaintext' : 'ciphertext') : undefined} value={action.result} />
    </div>
    <Feedback t={t} error={action.error} pending={action.pending} />
    <div className="xlocal-actions">
      <RunButton label={decode ? reverse : forward} pending={action.pending} />
      {action.result !== undefined && <button type="button" className="xlocal-button" onClick={() => {
        setValue(action.result ?? '');
        setDecode(!decode);
        setVisible(false);
        action.reset();
      }}>{t('useResult')}</button>}
    </div>
  </form>;
}

type Base64Result = { value: string } | { file: Blob };

function downloadBase64(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Base64Tool({ t }: ToolProps) {
  const [decode, setDecode] = useState(false);
  const [source, setSource] = useState<'sourceText' | 'sourceFile'>('sourceText');
  const [format, setFormat] = useState<Base64Format>('base64');
  const [value, setValue] = useState('');
  const [file, setFile] = useState<File>();
  const action = useAction<Base64Result>();
  const useFile = source === 'sourceFile';
  const result = action.result;
  const output = result && 'value' in result ? result.value : undefined;
  const decoded = result && 'file' in result ? result.file : undefined;

  function switchMode(next: boolean) {
    setDecode(next);
    setFile(undefined);
    action.reset();
  }

  function process() {
    void action.run(async () => {
      if (!useFile) return { value: base64ConvertText(value, decode, format) };
      if (!decode) return { value: await encodeBase64File(file ?? fail(), format) };
      if (file && file.size > MAX_ENCODED) fail('tooLong');
      return { file: decodeBase64File(file ? await file.text() : value, format) };
    });
  }

  return <form noValidate className="xlocal-panel" onChange={action.reset} onSubmit={(event) => submit(event, process)}>
    <Choice label={t('mode')} value={decode ? 'decode' : 'encode'} options={[[ 'encode', t('encode') ], [ 'decode', t('decode') ]]}
      onChange={(mode) => switchMode(mode === 'decode')} />
    <div className="xlocal-bar">
      <Choice label={t('source')} value={source} options={[[ 'sourceText', t('sourceText') ], [ 'sourceFile', t('sourceFile') ]]}
        onChange={(next) => { setSource(next); setFile(undefined); }} />
      <Select label={t('format')} value={format} options={base64Formats} onChange={setFormat} />
    </div>
    {useFile && <div className="xlocal-stack">
      <TextField key={Number(decode)} label={t(decode ? 'encodedFile' : 'sourceFile')} type="file"
        onChange={(event) => setFile(event.target.files?.[0])} />
      <p className="xlocal-muted">{t('localOnly')} · {t('fileSizeLimit')} {MAX_BASE64_FILE / 1024 ** 2} MiB</p>
    </div>}
    {(!useFile || !decode || !file) && <div className="xlocal-split">
      {(!useFile || (decode && !file)) && <TextArea label={t(decode ? 'encodedText' : 'sourceText')} value={value}
        spellCheck={false} dir="auto" onChange={(event) => setValue(event.target.value)} />}
      {(!useFile || !decode) && <Output t={t} value={output} />}
    </div>}
    {decoded && <div className="xlocal-actions">
      <span role="status">{t('result')} · {decoded.size} B · {decoded.type}</span>
      <button type="button" className="xlocal-button" onClick={() => downloadBase64(decoded, 'decoded.bin')}>
        <Download aria-hidden="true" />{t('downloadFile')}
      </button>
    </div>}
    <Feedback t={t} error={action.error} pending={action.pending} />
    <div className="xlocal-actions">
      <RunButton label={t(decode ? 'decode' : 'encode')} pending={action.pending} />
      {output !== undefined && <>
        <button type="button" className="xlocal-button" onClick={() => {
          switchMode(!decode);
          setValue(output);
        }}>{t('useResult')}</button>
        {useFile && <button type="button" className="xlocal-button" onClick={() => {
          downloadBase64(new Blob([output], { type: 'text/plain;charset=utf-8' }), 'encoded.txt');
        }}><Download aria-hidden="true" />{t('downloadFile')}</button>}
      </>}
    </div>
  </form>;
}

const hashAlgorithms: HashAlgorithm[] = ['MD5', ...shaAlgorithms, 'SHA3-256', 'SHA3-512'];

type DigestResult = { value: string } | { matches: boolean };

export function DigestTool({ t, hmac }: ToolProps & { hmac: boolean }) {
  const [algorithm, setAlgorithm] = useState<HashAlgorithm>('SHA-256');
  const [format, setFormat] = useState<DigestFormat>('hex');
  const [source, setSource] = useState<'sourceText' | 'sourceFile'>('sourceText');
  const [mode, setMode] = useState<'generate' | 'verify'>('generate');
  const [value, setValue] = useState('');
  const [file, setFile] = useState<File>();
  const [secret, setSecret] = useState('');
  const [visible, setVisible] = useState(false);
  const [signature, setSignature] = useState('');
  const action = useAction<DigestResult>();

  function process() {
    void action.run(async () => {
      if (!hmac) return { value: await digest(source === 'sourceText' ? value : file ?? fail(), algorithm, format) };
      const hash = algorithm as ShaAlgorithm;
      return mode === 'verify'
        ? { matches: await verifyHmac(value, secret, hash, format, signature) }
        : { value: await signHmac(value, secret, hash, format) };
    });
  }

  const computed = action.result && 'value' in action.result ? action.result.value : undefined;
  const matches = action.result && 'matches' in action.result ? action.result.matches : undefined;
  return <form noValidate className="xlocal-panel" onChange={action.reset} onSubmit={(event) => submit(event, process)}>
    {hmac
      ? <Choice label={t('mode')} value={mode} options={[[ 'generate', t('generate') ], [ 'verify', t('verify') ]]} onChange={setMode} />
      : <Choice label={t('source')} value={source} options={[[ 'sourceText', t('sourceText') ], [ 'sourceFile', t('sourceFile') ]]}
        onChange={(next) => { setSource(next); setFile(undefined); }} />}
    <div className="xlocal-fields">
      <Select label={t('algorithm')} value={algorithm} onChange={setAlgorithm} options={(hmac ? shaAlgorithms : hashAlgorithms).map((hash) =>
        [hash, ['MD5', 'SHA-1'].includes(hash) ? `${hash} · ${t('legacy')}` : hash])} />
      <Select label={t('format')} value={format} options={formats} onChange={setFormat} />
    </div>
    {hmac && <div className="xlocal-secret">
      <TextField label={t('secret')} type={visible ? 'text' : 'password'} value={secret} autoComplete="off" maxLength={4096}
        onChange={(event) => setSecret(event.target.value)} />
      <Visibility t={t} visible={visible} onToggle={() => setVisible(!visible)} />
    </div>}
    <div className="xlocal-split">
      {source === 'sourceText' ? <TextArea label={t('sourceText')} value={value} dir="auto" spellCheck={false}
        onChange={(event) => setValue(event.target.value)} /> : <div className="xlocal-stack">
        <TextField label={t('sourceFile')} type="file" required onChange={(event) => setFile(event.target.files?.[0])} />
        <p className="xlocal-muted">{t('localOnly')}{file && ` · ${file.size} B`}</p>
      </div>}
      {mode === 'verify'
        ? <TextArea label={t('expectedSignature')} required value={signature} spellCheck={false}
          onChange={(event) => setSignature(event.target.value)} />
        : <Output t={t} value={computed} />}
    </div>
    {matches !== undefined && <p className={matches ? 'xlocal-note' : 'xlocal-error'} role="status">
      {t(matches ? 'signatureMatch' : 'signatureMismatch')}
    </p>}
    <Feedback t={t} error={action.error} pending={action.pending} />
    <div className="xlocal-actions"><RunButton label={t(!hmac ? 'calculate' : mode)} pending={action.pending} /></div>
  </form>;
}
