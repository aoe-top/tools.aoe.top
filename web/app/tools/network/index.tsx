import { Button } from "../../components/ui/button";
import { useState } from "react";
import { Copy, Check, Globe, Search } from "lucide-react";
import { calculateSubnet, convertDomain, parseAddress } from "./model";
import { languages, ids, locale } from "../../registry";
import { labels } from "../../locales/ui";
import { catalog } from "../../locales/catalog";
import "./network.css";
const rows = {
  result:
    "查询结果|Results|結果|결과|Resultado|Résultat|Ergebnis|Resultado|Результат|Risultato",
  lookup:
    "查询|Look up|検索|조회|Consultar|Rechercher|Abfragen|Consultar|Проверить|Cerca",
  my: "我的 IP|My IP|自分の IP|내 IP|Mi IP|Mon IP|Meine IP|Meu IP|Мой IP|Il mio IP",
  calc: "计算|Calculate|計算|계산|Calcular|Calculer|Berechnen|Calcular|Рассчитать|Calcola",
  convert:
    "转换|Convert|変換|변환|Convertir|Convertir|Umwandeln|Converter|Преобразовать|Converti",
  invalid:
    "输入格式不正确，请参考示例。|Invalid input. Check the example.|入力形式を確認してください。|입력 형식을 확인하세요.|Entrada no válida. Revisa el ejemplo.|Format incorrect. Consultez l’exemple.|Eingabe prüfen, siehe Beispiel.|Entrada inválida. Veja o exemplo.|Проверьте формат по примеру.|Formato errato. Controlla l’esempio.",
  failure:
    "查询服务暂时不可用，请稍后重试。|Lookup unavailable. Try again later.|現在検索できません。後でお試しください。|잠시 후 다시 시도하세요.|Servicio no disponible. Reintenta más tarde.|Service indisponible. Réessayez plus tard.|Abfrage derzeit nicht möglich. Später erneut versuchen.|Serviço indisponível. Tente mais tarde.|Сервис недоступен. Повторите позже.|Servizio non disponibile. Riprova più tardi.",
  missing:
    "未提供|Not provided|情報なし|정보 없음|Sin datos|Non fourni|Nicht verfügbar|Sem dados|Нет данных|Non disponibile",
  notFound:
    "未找到该域名的公开注册记录。|No public registration record found.|公開登録情報が見つかりません。|공개 등록 정보가 없습니다.|Sin registro público.|Aucun enregistrement public.|Kein öffentlicher Eintrag gefunden.|Sem registro público.|Регистрация не найдена.|Nessun dato pubblico.",
  unsupported:
    "该顶级域名没有可用的查询服务。|This suffix has no available registry service.|このドメインは検索できません。|지원하지 않는 도메인입니다.|Sufijo no compatible.|Extension non prise en charge.|Endung nicht unterstützt.|Sufixo não compatível.|Зона не поддерживается.|Estensione non supportata.",
  limit:
    "查询过于频繁，请稍后重试。|Too many requests. Please wait.|しばらくお待ちください。|요청이 너무 많습니다.|Demasiadas consultas.|Trop de requêtes.|Zu viele Anfragen.|Muitas consultas.|Слишком много запросов.|Troppe richieste.",
  copy: "复制结果|Copy results|結果をコピー|결과 복사|Copiar resultados|Copier|Kopieren|Copiar|Копировать|Copia",
  copied:
    "已复制|Copied|コピー済み|복사됨|Copiado|Copié|Kopiert|Copiado|Скопировано|Copiato",
  ip: "IP 地址|IP address|IP アドレス|IP 주소|Dirección IP|Adresse IP|IP-Adresse|Endereço IP|IP-адрес|Indirizzo IP",
  location:
    "大致位置|Approximate location|おおよその位置|대략적인 위치|Ubicación aproximada|Localisation estimée|Ungefährer Standort|Localização aproximada|Примерное местоположение|Posizione approssimativa",
  organization:
    "网络组织|Network operator|ネットワーク事業者|네트워크 사업자|Operador|Opérateur|Netzbetreiber|Operadora|Оператор|Operatore",
  private:
    "非公网地址，无地理定位|Non-public address, no geolocation|非公開アドレス、位置情報なし|비공개 주소, 위치 없음|Dirección no pública|Adresse non publique|Nicht öffentliche Adresse|Endereço não público|Непубличный адрес|Indirizzo non pubblico",
  source: "数据来源|Source|出典|출처|Fuente|Source|Quelle|Fonte|Источник|Fonte",
  domain:
    "域名|Domain|ドメイン|도메인|Dominio|Domaine|Domain|Domínio|Домен|Dominio",
  registrar:
    "注册商|Registrar|レジストラ|등록기관|Registrador|Bureau d’enregistrement|Registrar|Registrador|Регистратор|Registrar",
  registeredAt:
    "注册时间|Registered|登録日|등록일|Registro|Création|Registriert|Registro|Регистрация|Registrazione",
  updatedAt:
    "更新时间|Updated|更新日|수정일|Actualización|Mise à jour|Aktualisiert|Atualização|Обновление|Aggiornamento",
  expiresAt:
    "到期时间|Expiration|有効期限|만료일|Vencimiento|Expiration|Ablauf|Expiração|Срок действия|Scadenza",
  statuses: "域名状态|Status|状態|상태|Estado|État|Status|Estado|Статус|Stato",
  nameservers:
    "名称服务器|Nameservers|ネームサーバー|네임서버|Servidores DNS|Serveurs DNS|Nameserver|Servidores DNS|Серверы DNS|Server DNS",
  mask: "子网掩码|Mask|マスク|마스크|Máscara|Masque|Netzmaske|Máscara|Маска|Maschera",
  network:
    "网络地址|Network|ネットワーク|네트워크|Red|Réseau|Netzwerk|Rede|Сеть|Rete",
  range:
    "地址范围|Address range|アドレス範囲|주소 범위|Rango|Plage|Adressbereich|Intervalo|Диапазон|Intervallo",
  count:
    "地址总数|Addresses|アドレス数|주소 수|Direcciones|Adresses|Adressen|Endereços|Адресов|Indirizzi",
  usable:
    "可用范围|Usable range|利用可能範囲|사용 가능 범위|Rango útil|Plage utilisable|Nutzbarer Bereich|Intervalo útil|Доступный диапазон|Intervallo utile",
  broadcast:
    "广播地址|Broadcast|ブロードキャスト|브로드캐스트|Difusión|Diffusion|Broadcast|Broadcast|Широковещательный адрес|Broadcast",
};
type Key = keyof typeof rows;
type Data = Record<string, string | number | string[]>;
export default function Network({ id, lang }: { id: string; lang: string }) {
  const ui = labels(lang),
    t = (k: Key) => rows[k].split("|")[Object.keys(languages).indexOf(lang)];
  const [text, enter] = useState(""),
    [out, set] = useState<Data>(),
    [busy, wait] = useState(false),
    [error, fail] = useState<Key>(),
    [copied, mark] = useState("");
  const online = id === "ip" || id === "whois",
    example = (
      {
        ip: "8.8.8.8",
        whois: "example.com",
        subnet: "192.168.1.24/24",
        punycode: "例子.中国",
      } as Record<string, string>
    )[id];
  function clear() {
    fail(undefined);
    mark("");
    set(undefined);
  }
  async function run(me = false) {
    clear();
    const value = text.trim();
    if (id === "subnet") {
      const n = calculateSubnet(value);
      if (!n) return fail("invalid");
      const d: Data = {
        CIDR: n.cidr,
        mask: n.mask,
        network: n.network,
        range: n.first + " – " + n.last,
        count: String(n.count),
      };
      if (n.ipv4) {
        d.usable = `${n.ipv4.usableFirst} – ${n.ipv4.usableLast} (${n.ipv4.usableCount})`;
        if (n.ipv4.broadcast) d.broadcast = n.ipv4.broadcast;
      }
      return set(d);
    }
    const domain = convertDomain(value);
    if (id === "punycode")
      return domain
        ? set({ Punycode: domain.ascii, Unicode: domain.unicode })
        : fail("invalid");
    if (
      !me &&
      (id === "ip" ? !parseAddress(value) : !domain?.ascii.includes("."))
    )
      return fail("invalid");
    wait(true);
    try {
      const r = await fetch(
        "/api/v1/" + (me ? "ip/me" : id === "ip" ? "ip/lookup" : "whois"),
        {
          signal: AbortSignal.timeout(23000),
          ...(me
            ? {}
            : {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(
                  id === "ip" ? { ip: value } : { domain: domain!.ascii },
                ),
              }),
        },
      );
      const d = await r.json();
      if (!r.ok)
        return fail(
          r.status === 429
            ? "limit"
            : r.status === 404
              ? "notFound"
              : r.status === 422
                ? "unsupported"
                : r.status === 400
                  ? "invalid"
                  : "failure",
        );
      if (me) enter(d.ip);
      if (id === "ip") {
        let country = d.country;
        if (d.countryCode && /^[A-Z]{2}$/.test(d.countryCode))
          country =
            new Intl.DisplayNames([locale(lang)], { type: "region" }).of(
              d.countryCode,
            ) || country;
        const data: Data = {
          ip: `${d.ip} (IPv${d.version})`,
          location:
            d.scope === "public"
              ? [country, d.region, d.city].filter(Boolean).join(" · ")
              : t("private"),
        };
        if (d.scope === "public")
          Object.assign(data, {
            ASN: d.asn ? "AS" + d.asn : null,
            organization: d.organization,
            source: `${d.source} · ${d.databaseDate}`,
          });
        set(data);
      } else {
        const data: Data = {
          domain: d.domain,
          registrar: d.registrar,
          statuses: d.statuses,
          nameservers: d.nameservers,
          source: `${d.source} · ${d.registry}`,
        };
        for (const k of ["registeredAt", "updatedAt", "expiresAt"])
          data[k] =
            d[k] && Number.isFinite(Date.parse(d[k]))
              ? new Date(d[k]).toLocaleString(locale(lang))
              : d[k];
        set(data);
      }
    } catch {
      fail("failure");
    } finally {
      wait(false);
    }
  }
  const list = Object.entries(out || {}).map(([k, v]) => [
    Object.hasOwn(rows, k) ? t(k as Key) : k,
    (Array.isArray(v) ? v.join("\n") : String(v || "")) || t("missing"),
  ]);
  const plain = list.map((pair) => pair.join("  ")).join("\n");
  return (
    <div className="panel vstack xm-network">
      {online && (
        <div className="row flow">
          {["ip", "whois"].map((k) => (
            <a
              key={k}
              className={"chip " + (k === id ? "on" : "")}
              href={`/${lang}/tools/${k}`}
            >
              {catalog[lang][ids.indexOf(k)][0]}
            </a>
          ))}
        </div>
      )}
      <form
        className="row flow"
        onSubmit={(e) => {
          e.preventDefault();
          void run();
        }}
      >
        <input
          className="field grow"
          value={text}
          placeholder={example}
          aria-label={catalog[lang][ids.indexOf(id)][0]}
          disabled={busy}
          onChange={(e) => {
            enter(e.target.value);
            clear();
          }}
          spellCheck={false}
          autoComplete="off"
          maxLength={1024}
        />
        <Button disabled={busy}>
          <Search size={16} />
          {t(online ? "lookup" : id === "subnet" ? "calc" : "convert")}
        </Button>
        {id === "ip" && (
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => run(true)}
          >
            <Globe size={16} />
            {t("my")}
          </Button>
        )}
      </form>
      <small>
        {online ? ui.online : ui.local}{" "}
        <button
          className="link"
          disabled={busy}
          onClick={() => {
            enter(example);
            clear();
          }}
        >
          {ui.example} · {example}
        </button>
      </small>
      {error && (
        <p className="notice" role="alert">
          {t(error)}
        </p>
      )}
      {busy && (
        <div className="vstack" role="status">
          {ui.loading}
          <span className="skeleton" />
          <span className="skeleton" />
        </div>
      )}
      {out && (
        <div aria-live="polite">
          <div className="row spread">
            <h2>{t("result")}</h2>
            <Button
              variant="outline"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(plain);
                  mark("ok");
                } catch {
                  mark("manual");
                }
              }}
            >
              {copied === "ok" ? <Check size={16} /> : <Copy size={16} />}
              {t(copied === "ok" ? "copied" : "copy")}
            </Button>
          </div>
          {copied === "manual" && (
            <textarea
              readOnly
              value={plain}
              onFocus={(e) => e.target.select()}
            />
          )}
          <dl>
            {list.map(([k, v]) => (
              <div className="item" key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {id === "ip" && (
        <small>
          <a
            className="link"
            href="https://db-ip.com"
            target="_blank"
            rel="noreferrer"
          >
            IP Geolocation by DB-IP
          </a>{" "}
          ·{" "}
          <a
            className="link"
            href="https://creativecommons.org/licenses/by/4.0/"
            rel="noreferrer"
          >
            CC BY 4.0
          </a>
        </small>
      )}
    </div>
  );
}
