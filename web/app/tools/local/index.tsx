import { Calculator, DateCalculator, Percent, Random, Timestamp, UuidTool } from './calculation-tools';
import { Bases, Colors, Units } from './converters';
import { Base64Tool, DigestTool, Encoding, Password } from './crypto-tools';
import type { Preset } from '../../content/types';
import { translate } from './i18n';
import { Storage } from './storage';
import './local.css';

function Workspace({ id, lang, preset }: { id: string; lang: string; preset?: Preset }) {
  const props = { lang, t: translate(lang) };
  const calc = { ...props, id, preset };
  switch (id) {
    case 'password': return <Password {...props} />;
    case 'aes':
    case 'url': return <Encoding {...props} kind={id} />;
    case 'base64': return <Base64Tool {...props} />;
    case 'hash':
    case 'hmac': return <DigestTool {...props} hmac={id === 'hmac'} />;
    case 'calculator': return <Calculator {...props} />;
    case 'units': return <Units {...calc} />;
    case 'base-converter': return <Bases {...props} />;
    case 'timestamp': return <Timestamp {...props} />;
    case 'date': return <DateCalculator {...calc} />;
    case 'percent': return <Percent {...calc} />;
    case 'random': return <Random {...props} />;
    case 'uuid': return <UuidTool {...props} />;
    case 'color-converter': return <Colors {...props} />;
    case 'storage': return <Storage {...props} />;
    default: return null;
  }
}

export default function LocalTool({ id, lang, preset }: { id: string; lang: string; preset?: Preset }) {
  return <div className="xlocal"><Workspace key={id} id={id} lang={lang} preset={preset} /></div>;
}
