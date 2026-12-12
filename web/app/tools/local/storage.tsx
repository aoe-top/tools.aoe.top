import { RefreshCw, Trash2 } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Units } from './converters';
import type { Message } from './i18n';
import { Feedback, Output } from './workspace';
import type { ToolProps } from './workspace';

const localEntries = () => {
  const storage = window.localStorage;
  const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index));
  return keys.flatMap((key) => {
    if (key === null) return [];
    const value = storage.getItem(key);
    return value === null ? [] : [{ key, value }];
  }).sort((a, b) => a.key.localeCompare(b.key));
};

type Entry = ReturnType<typeof localEntries>[number];

export function Storage(props: ToolProps) {
  const { t } = props;
  const id = useId();
  const [visible, setVisible] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [selected, setSelected] = useState<string>();
  const [target, setTarget] = useState<Entry>();
  const [error, setError] = useState<Message>();
  const [removed, setRemoved] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const refresh = useRef<HTMLButtonElement>(null);

  function read() {
    setRemoved(false);
    try {
      setEntries(localEntries());
      setError(undefined);
    } catch {
      setEntries([]);
      setError('storageUnavailable');
    }
  }

  useEffect(() => {
    if (!visible) return;
    const refreshFromAnotherTab = (event: StorageEvent) => {
      if (event.storageArea === window.localStorage) read();
    };
    window.addEventListener('storage', refreshFromAnotherTab);
    return () => window.removeEventListener('storage', refreshFromAnotherTab);
  }, [visible]);

  function confirm(entry: Entry) {
    setTarget(entry);
    dialog.current?.showModal();
  }

  function remove() {
    if (!target) return;
    let status: Message | undefined;
    try {
      const storage = window.localStorage;
      if (storage.getItem(target.key) !== target.value) status = 'storageChanged';
      else storage.removeItem(target.key);
    } catch {
      status = 'storageUnavailable';
    }
    read();
    if (status) setError(status);
    else setRemoved(true);
    dialog.current?.close();
    refresh.current?.focus();
  }

  const keyName = (key: string) => key === '' ? t('emptyKey') : key;
  const active = entries.find((entry) => entry.key === selected);
  return <div className="xlocal-stack">
    <Units {...props} storage />
    <section className="xlocal-panel" aria-label={t('siteStorage')}>
      <div className="xlocal-bar">
        <button type="button" className="xlocal-button" aria-expanded={visible} aria-controls={id} onClick={() => {
          setVisible(!visible);
          if (visible) {
            setSelected(undefined);
            setEntries([]);
            setError(undefined);
            setRemoved(false);
          } else read();
        }}>{t(visible ? 'hideSiteStorage' : 'siteStorage')}</button>
        {visible && <button ref={refresh} type="button" className="xlocal-button" onClick={read}>
          <RefreshCw aria-hidden="true" />{t('refresh')}
        </button>}
      </div>
      <div id={id} className="xlocal-stack" hidden={!visible}>
        <p className="xlocal-muted">{t('siteStorageScope')}</p>
        <Feedback t={t} error={error} />
        {removed && <p className="xlocal-note" role="status">{t('storageRemoved')}</p>}
        {!error && entries.length === 0 && <p className="xlocal-muted">{t('storageEmpty')}</p>}
        {entries.length > 0 && <ul className="xlocal-storage-list">
          {entries.map((entry) => <li key={entry.key}>
            <button type="button" className="xlocal-key" aria-pressed={selected === entry.key} onClick={() => setSelected((key) => key === entry.key ? undefined : entry.key)}>
              <code dir="auto">{keyName(entry.key)}</code>
            </button>
            <button type="button" className="xlocal-button xlocal-icon" aria-label={`${t('remove')} ${keyName(entry.key)}`} onClick={() => confirm(entry)}>
              <Trash2 aria-hidden="true" />
            </button>
          </li>)}
        </ul>}
        {active && <Output t={t} label={t('storedValue')} value={active.value} />}
      </div>
      <dialog ref={dialog} className="xlocal-dialog" aria-labelledby={`${id}-confirm`} onClose={() => setTarget(undefined)}>
        <p id={`${id}-confirm`}>{t('confirmRemoval')}</p>
        <code dir="auto">{target && keyName(target.key)}</code>
        <div className="xlocal-actions">
          <button type="button" className="xlocal-button" autoFocus onClick={() => dialog.current?.close()}>{t('cancel')}</button>
          <button type="button" className="xlocal-button xlocal-danger" onClick={remove}>{t('remove')}</button>
        </div>
      </dialog>
    </section>
  </div>;
}
