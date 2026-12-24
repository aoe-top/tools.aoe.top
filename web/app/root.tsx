import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLocation,
} from "react-router";
import { languages, locale } from "./registry";
import "./styles.css";
// Runs before hydration: theme first, then reserve ad space only for stored "all" consent
// (never on search pages, ?q= or a router query in history.state, which load no ads; this
// matches `eligible` in components/privacy.tsx).
const boot = `try{let t=localStorage.getItem('theme');document.documentElement.classList.toggle('dark',t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme:dark)').matches))}catch{}try{if(localStorage.getItem('consent')==='all'&&!new URLSearchParams(location.search).has('q')&&!history.state?.usr?.query)document.documentElement.dataset.ads='1'}catch{}`;
export function Layout({ children }: { children: React.ReactNode }) {
  const lang = useLocation().pathname.split("/")[1];
  return (
    <html
      lang={locale(Object.hasOwn(languages, lang) ? lang : "en")}
      suppressHydrationWarning
    >
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <meta name="referrer" content="no-referrer" />
        <link
          rel="icon"
          href="/favicon.ico"
          media="(prefers-color-scheme: light)"
        />
        <link
          rel="icon"
          href="/favicon-dark.ico"
          media="(prefers-color-scheme: dark)"
        />
        <link
          rel="apple-touch-icon"
          sizes="180x180"
          href="/apple-touch-icon.png"
        />
        <script dangerouslySetInnerHTML={{ __html: boot }} />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}
export default function Root() {
  return <Outlet />;
}
