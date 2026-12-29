import { useEffect, useId, useRef, useState } from "react";
import adminAppIcon from './admin-app-icon.png';
import { ApkDownloadButton } from '../components/common/apk-download-button.jsx';
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Link,
  NavLink,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useOutletContext,
  useParams,
} from "react-router-dom";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { MotionConfig, motion } from "framer-motion";
import {
  Activity,
  Archive,
  ArrowDownToLine,
  ArrowRight,
  Bell,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Code2,
  Database,
  Eye,
  EyeOff,
  FileText,
  Gauge,
  GitBranch,
  HardDrive,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Moon,
  Package,
  Radio,
  RefreshCw,
  Search,
  Settings2,
  Shield,
  Sun,
  Terminal,
  Zap,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import "./portal.css";

const groups = [
  [
    "Monitor",
    [
      ["overview", "System overview", LayoutDashboard],
      ["quotas", "API quotas", Zap],
      ["server", "Server and hosting", Radio],
      ["analytics", "Website analytics", Activity],
      ["api-monitor", "API monitoring", Radio],
      ["ai", "SIA AI quota", Zap],
      ["youtube", "YouTube quota", Activity],
      ["whatsapp", "WhatsApp delivery", Radio],
      ["database", "Database", Database],
      ["performance", "Performance", Gauge],
    ],
  ],
  [
    "Operations",
    [
      ["optimization", "Optimization", Zap],
      ["media", "Media storage", HardDrive],
      ["deployments", "Deployments", GitBranch],
      ["application-releases", "Application releases", Package],
      ["dependencies", "Dependencies", Package],
      ["testing", "Testing & builds", Terminal],
      ["backups", "Backups", Archive],
      ["restore", "Restore", Archive],
      ["source", "Source inventory", Code2],
    ],
  ],
  [
    "Workspace",
    [
      ["configuration", "Integrations", Settings2],
      ["environment", "Environment", Code2],
      ["login-settings", "Login settings", LockKeyhole],
      ["security", "Security", Shield],
      ["logs", "Event logs", FileText],
      ["notifications", "Alerts", Bell],
      ["notes", "Developer notes", FileText],
      ["settings", "Preferences", Settings2],
    ],
  ],
];
const entries = groups.flatMap(([, links]) => links);
const dashboardNav = [
  ["overview", "Overview"], ["quotas", "API quotas"], ["server", "Server"], ["analytics", "Traffic"], ["database", "Database"],
  ["performance", "Performance"], ["backups", "Backups"], ["configuration", "Configuration"], ["environment", "Environment"],
  ["login-settings", "Login settings"], ["security", "Security"], ["logs", "Logs"],
];
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 15_000 } },
});
const labelFor = (slug) => entries.find(([id]) => id === slug)?.[1];
const formatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  dateStyle: "medium",
  timeStyle: "short",
});
const show = (value) =>
  value == null || value === ""
    ? "Unavailable"
    : typeof value === "boolean"
      ? value
        ? "Yes"
        : "No"
      : typeof value === "number"
        ? value.toLocaleString("en-IN", { maximumFractionDigits: 3 })
        : /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d/.test(value)
          ? formatter.format(new Date(value)) + " IST"
          : value;
const readPreference = (key, fallback) => {
  try {
    return localStorage.getItem("sgs-developer-" + key) || fallback;
  } catch {
    return fallback;
  }
};
function usePreference(key, fallback) {
  const [value, setValue] = useState(() => readPreference(key, fallback));
  useEffect(() => {
    try {
      localStorage.setItem("sgs-developer-" + key, value);
    } catch {
      /* Preferences are optional. */
    }
  }, [key, value]);
  return [value, setValue];
}

async function request(
  path,
  { method = "GET", data, csrf, signal, download } = {},
) {
  const response = await fetch("/api/developer" + path, {
    method,
    signal,
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      ...(data && { "Content-Type": "application/json" }),
      ...(csrf && { "X-SGS-CSRF": csrf }),
    },
    body: data ? JSON.stringify(data) : undefined,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw Object.assign(
      new Error(body.message || "The service could not complete this request."),
      { status: response.status },
    );
  }
  if (response.status === 204) return null;
  if (download) {
    const object = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = object;
    link.download = download;
    link.click();
    setTimeout(() => URL.revokeObjectURL(object), 1500);
    return null;
  }
  return response.json();
}

function Brand() {
  return (
    <div className="dp-brand">
      <span className="dp-mark">
        <Terminal size={21} />
      </span>
      <div>
        <strong>SGS Developer</strong>
        <small>Anurag Code&apos;s</small>
      </div>
    </div>
  );
}

function PasswordField({
  creating = false, label = "Password", name = "password", required = true, disabled = false,
  minLength = creating ? 16 : 12, autoComplete = creating ? "new-password" : "current-password",
}) {
  const id = useId();
  const [show, setShow] = useState(false);
  return (
    <div className="dp-password-field">
      <label htmlFor={id}>{label}</label>
      <div className="dp-password-input">
        <input
          id={id}
          name={name}
          type={show ? "text" : "password"}
          placeholder={
            autoComplete === "new-password" ? "At least " + minLength + " characters" : "Enter your password"
          }
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          minLength={minLength}
          maxLength={72}
          required={required}
          disabled={disabled}
        />
        <button
          className="dp-password-toggle"
          type="button"
          disabled={disabled}
          aria-label={(show ? "Hide " : "Show ") + label.toLowerCase()}
          aria-pressed={show}
          onClick={() => setShow((value) => !value)}
        >
          {show ? (
            <Eye size={19} aria-hidden="true" />
          ) : (
            <EyeOff size={19} aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
}

function Credentials({ submit, reauth = false, creating = false, unavailable = false }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return (
    <form
      className="dp-form"
      onSubmit={async (event) => {
        event.preventDefault();
        if (pending || unavailable) return;
        const form = event.currentTarget;
        const data = Object.fromEntries(new FormData(form));
        setPending(true);
        setError("");
        try {
          await submit(data);
        } catch (problem) {
          setError(
            problem.status === 404
              ? "Developer access is disabled. Enable it on the backend and try again."
              : problem.message,
          );
          form.elements.password.value = "";
        } finally {
          setPending(false);
        }
      }}
    >
      {!reauth && (
        <label>
          Developer email
          <input
            name="email"
            type="email"
            placeholder="name@example.com"
            autoComplete="username"
            maxLength={254}
            required
          />
        </label>
      )}
      <PasswordField creating={creating} disabled={pending || unavailable}/>
      {error && (
        <p role="alert" className="dp-error">
          {error}
        </p>
      )}
      <button className="dp-primary" disabled={pending || unavailable}>
        {pending ? "Verifying…" : reauth ? "Verify password" : creating ? "Create account" : "Sign in"}{" "}
        <ArrowRight size={17} />
      </button>
    </form>
  );
}

function AuthFrame({ theme, toggle, children }) {
  return (
    <div className="dp-auth-shell">
      <header className="dp-auth-header">
        <div className="dp-auth-nav">
          <Link to="/developer/login" aria-label="SGS Developer sign-in">
            <Brand />
          </Link>
          <nav className="dp-auth-links" aria-label="Developer access">
            <a className="dp-auth-store" href="/">
              Storefront <ArrowRight size={14} />
            </a>
            <NavLink to="/developer/login" end>
              Sign in
            </NavLink>
            <NavLink to="/developer/setup" end>
              Create account
            </NavLink>
            <button
              className="dp-icon"
              type="button"
              onClick={toggle}
              aria-label={
                theme === "dark"
                  ? "Switch to light theme"
                  : "Switch to dark theme"
              }
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </nav>
        </div>
      </header>
      <main className="dp-auth-main">
        <aside className="dp-auth-intro" aria-label="About the workspace">
          <div className="dp-auth-graphic" aria-hidden="true">
            <div className="dp-auth-lock">
              <LockKeyhole size={34} strokeWidth={1.4} />
            </div>
          </div>
          <p className="dp-auth-workspace">Developer Control Center</p>
          <p className="dp-auth-description">
            Monitor store health, integrations and backups from your private
            workspace.
          </p>
        </aside>
        <section
          className="dp-auth-card"
          aria-labelledby="developer-auth-title"
        >
          {children}
        </section>
      </main>
    </div>
  );
}

function AccessNotice({ retry }) {
  return (
    <div className="dp-auth-notice" role="status">
      <CircleAlert size={19} aria-hidden="true" />
      <div>
        <strong>Developer access is off</strong>
        <p>Enable the portal in the backend, then check again.</p>
        <button className="dp-auth-text-button" type="button" onClick={retry}>
          Check again
        </button>
      </div>
    </div>
  );
}

const adminAccountPath = "/developer?create=admin#login-settings";
const adminAccountLoginPath = "/developer/login?create=admin";
const isAdminCreation = search => new URLSearchParams(search).get("create") === "admin";

function useSignIn(target = "/developer") {
  const navigate = useNavigate();
  const client = useQueryClient();
  return async (session) => {
    await client.cancelQueries({ queryKey: ["developer-session"] });
    client.setQueryData(["developer-session"], session);
    navigate(target, { replace: true });
  };
}

function Login({ session, unavailable, retry, theme, toggle }) {
  const adminOnly = isAdminCreation(useLocation().search);
  const target = adminOnly ? adminAccountPath : "/developer/overview";
  const signIn = useSignIn(adminOnly ? target : "/developer");
  if (session) return <Navigate to={target} replace />;
  return (
    <AuthFrame theme={theme} toggle={toggle}>
      <header className="dp-auth-card-heading">
        <h1 id="developer-auth-title">Developer sign-in</h1>
        <p>{adminOnly ? "Sign in as a developer to create an admin account." : "Use your email and password."}</p>
      </header>
      {unavailable && <AccessNotice retry={retry} />}
      <Credentials
        unavailable={unavailable}
        submit={async (data) =>
          signIn(await request("/login", { method: "POST", data }))
        }
      />
      <p className="dp-auth-footer">
        Setting up your account?{" "}
        <Link to={adminOnly ? "/developer/setup?create=admin" : "/developer/setup"}>
          Create an account
          <ArrowRight size={16} />
        </Link>
      </p>
    </AuthFrame>
  );
}

function Setup({ session, unavailable, retry, theme, toggle }) {
  const adminOnly = isAdminCreation(useLocation().search);
  const signIn = useSignIn(adminOnly ? adminAccountPath : "/developer");

  if (session) return <Navigate to={adminOnly ? adminAccountPath : "/developer/overview"} replace />;
  return <AuthFrame theme={theme} toggle={toggle}>
    <header className="dp-auth-card-heading">
      <h1 id="developer-auth-title">Create developer account</h1>
      <p>Enter your email and choose a password.</p>
    </header>
    {unavailable && <AccessNotice retry={retry}/>}
    <Credentials
      creating
      unavailable={unavailable}
      submit={async data => signIn(await request("/setup/finish", { method: "POST", data }))}
    />
    <p className="dp-auth-footer">
      Already have an account?{" "}
      <Link to={adminOnly ? adminAccountLoginPath : "/developer/login"}>Sign in <ArrowRight size={16}/></Link>
    </p>
  </AuthFrame>;
}

function useMutationRequest(session) {
  const client = useQueryClient();
  return async (path, data, method = "POST") => {
    try {
      return await request(path, { method, data, csrf: session.csrf });
    } catch (error) {
      if (error.status === 401) {
        client.removeQueries({
          predicate: (query) => query.queryKey[0] !== "developer-session",
        });
        client.setQueryData(["developer-session"], null);
      }
      throw error;
    }
  };
}

function Palette({ dialog }) {
  const [query, setQuery] = useState("");
  const navigate=useNavigate();
  const filtered = entries.filter(([, name]) =>
    name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <dialog
      className="dp-palette"
      ref={dialog}
      aria-label="Find a dashboard section"
      onClose={() => setQuery("")}
      onClick={(event) => {
        if (event.target === event.currentTarget) dialog.current.close();
      }}
    >
      <div
        className="dp-palette-body"
        onKeyDown={(event) => {
          if (
            event.key === "Enter" &&
            event.target.tagName === "INPUT" &&
            filtered.length
          ) {
            navigate("/developer#"+filtered[0][0]);
            document.getElementById(filtered[0][0])?.scrollIntoView({block:"start"});
            dialog.current.close();
          }
        }}
      >
        <label className="dp-command-search">
          <Search size={20} />
          <input
            aria-label="Search dashboard sections"
            placeholder="Find a section…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <div className="dp-command-results">
          {filtered.length ? (
            filtered.map(([slug, name, Icon]) => (
              <Link to={"/developer#" + slug} key={slug} onClick={() => {dialog.current.close();document.getElementById(slug)?.scrollIntoView({block:"start"});}}>
                <Icon size={17}/> {name} <ArrowRight size={15}/>
              </Link>
            ))
          ) : (
            <p>No matching sections.</p>
          )}
        </div>
      </div>
    </dialog>
  );
}

function DeveloperLayout({session,theme,toggle}) {
  const [logoutError,setLogoutError]=useState('');
  const [observedSection,setObservedSection]=useState(null);
  const dialog=useRef(null);
  const navigation=useRef(null);
  const location=useLocation();
  const client=useQueryClient();
  const act=useMutationRequest(session);
  const requestedSection=location.hash.slice(1);
  const linkedSection=dashboardNav.some(([id])=>id===requestedSection)?requestedSection:'overview';
  const activeSection=observedSection?.key===location.key?observedSection.id:linkedSection;
  useEffect(()=>{
    let frame;
    const sections=dashboardNav.map(([id])=>document.getElementById(id)).filter(Boolean).reverse();
    const onScroll=()=>{
      if(frame!==undefined)return;
      frame=requestAnimationFrame(()=>{
        frame=undefined;
        const edge=navigation.current?.getBoundingClientRect().bottom||0;
        const target=document.getElementById(linkedSection)?.getBoundingClientRect();
        const nearBottom=window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-2;
        const id=nearBottom&&requestedSection===linkedSection&&target?.bottom>edge&&target.top<window.innerHeight
          ? linkedSection : sections.find(section=>section.getBoundingClientRect().top<=Math.max(edge+24,140))?.id||'overview';
        setObservedSection(previous=>previous?.key===location.key&&previous.id===id?previous:{key:location.key,id});
      });
    };
    window.addEventListener('scroll',onScroll,{passive:true});
    return ()=>{
      window.removeEventListener('scroll',onScroll);
      if(frame!==undefined)cancelAnimationFrame(frame);
    };
  },[linkedSection,location.key,requestedSection]);
  useEffect(()=>{
    const nav=navigation.current;
    const selected=nav?.querySelector('[aria-current="location"]');
    if(!selected)return;
    const bounds=nav.getBoundingClientRect(), item=selected.getBoundingClientRect();
    if(item.left<bounds.left)nav.scrollLeft+=item.left-bounds.left;
    if(item.right>bounds.right)nav.scrollLeft+=item.right-bounds.right;
  },[activeSection]);
  useEffect(()=>{
    const shortcut=event=>{
      if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){
        event.preventDefault();
        if(!dialog.current?.open)dialog.current?.showModal();
      }
    };
    window.addEventListener('keydown',shortcut);
    return ()=>window.removeEventListener('keydown',shortcut);
  },[]);
  const logout=async()=>{
    try{
      await act('/logout',{});
      client.removeQueries({predicate:query=>query.queryKey[0]!=='developer-session'});
      client.setQueryData(['developer-session'],null);
    }catch{setLogoutError('Could not sign out. Retry when the server is reachable.');}
  };
  return <div className="dp-unified">
    <header className="dp-unified-header">
      <div className="dp-header-lead"><Brand/></div>
      <div className="dp-header-actions">
        <button className="dp-icon" aria-label="Find a section" onClick={()=>dialog.current.showModal()}><Search size={18}/></button>
        <button className="dp-icon" aria-label={theme==='dark'?'Switch to light theme':'Switch to dark theme'} onClick={toggle}>{theme==='dark'?<Sun size={18}/>:<Moon size={18}/>}</button>
        <button className="dp-icon" aria-label="Sign out" onClick={logout}><LogOut size={18}/></button>
      </div>
      <nav className="dp-anchor-nav" aria-label="Dashboard sections" ref={navigation}>
        {dashboardNav.map(([id,label])=><Link key={id} to={'/developer#'+id}
          aria-current={activeSection===id?'location':undefined}
          onClick={()=>document.getElementById(id)?.scrollIntoView({block:'start'})}>{label}</Link>)}
      </nav>
    </header>
    {logoutError&&<p className="dp-error" role="alert">{logoutError}</p>}
    <main className="dp-content"><Outlet context={session}/></main>
    <Palette dialog={dialog}/>
  </div>;
}

function Pagination({ index, setIndex, more }) {
  return (
    <div className="dp-pagination">
      <button
        className="dp-icon"
        aria-label="Previous page"
        disabled={!index}
        onClick={() => setIndex(index - 1)}
      >
        <ChevronLeft size={17} />
      </button>
      <span>Page {index + 1}</span>
      <button
        className="dp-icon"
        aria-label="Next page"
        disabled={!more}
        onClick={() => setIndex(index + 1)}
      >
        <ChevronRight size={17} />
      </button>
    </div>
  );
}
function DataTable({ title, columns, rows }) {
  const [index, setIndex] = useState(0);
  const size = 15;
  const page = Math.min(index, Math.max(0, Math.ceil(rows.length / size) - 1));
  return (
    <section className="dp-surface dp-table">
      <h2>{title}</h2>
      {rows.length ? (
        <>
          <div
            className="dp-table-scroll"
            tabIndex={0}
            role="region"
            aria-label={title}
          >
            <table>
              <thead>
                <tr>
                  {columns.map((heading) => (
                    <th scope="col" key={heading}>
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows
                  .slice(page * size, (page + 1) * size)
                  .map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {row.map((value, i) => (
                        <td key={i}>
                          {typeof value === "object" && value?.$$typeof
                            ? value
                            : show(value)}
                        </td>
                      ))}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          {rows.length > size && (
            <Pagination
              index={page}
              setIndex={setIndex}
              more={(page + 1) * size < rows.length}
            />
          )}
        </>
      ) : (
        <p className="dp-empty">No records in this range.</p>
      )}
    </section>
  );
}
const titles = {
  overview: "Requests this process received by minute",
  analytics: "Sampled page views by day",
  "api-monitor": "Requests by minute",
  ai: "Estimated neurons by UTC day",
  youtube: "Search reservations by Pacific day",
  performance: "Performance samples by day",
};
function ActivityChart({ title, rows }) {
  return (
    <section className="dp-surface dp-chart">
      <h2>{title || "Activity"}</h2>
      <div className="dp-chart-body">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={rows}
            margin={{ left: 0, right: 14, bottom: 0, top: 18 }}
          >
            <defs>
              <linearGradient id="activity-fill" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor="var(--dp-accent)"
                  stopOpacity={0.42}
                />
                <stop
                  offset="95%"
                  stopColor="var(--dp-accent)"
                  stopOpacity={0.02}
                />
              </linearGradient>
            </defs>
            <CartesianGrid
              stroke="var(--dp-border)"
              vertical={false}
              strokeDasharray="3 5"
            />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              minTickGap={28}
              tick={{ fill: "var(--dp-muted)", fontSize: 11 }}
            />
            <YAxis
              allowDecimals={false}
              axisLine={false}
              tickLine={false}
              width={38}
              tick={{ fill: "var(--dp-muted)", fontSize: 11 }}
            />
            <Tooltip
              contentStyle={{
                background: "var(--dp-surface)",
                borderColor: "var(--dp-border)",
                color: "var(--dp-text)",
              }}
            />
            <Area
              type="monotone"
              dataKey="value"
              name="Measured"
              stroke="var(--dp-accent)"
              strokeWidth={2}
              fill="url(#activity-fill)"
              dot={rows.length < 3}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function Skeleton() {
  return (
    <div className="dp-cards" role="status" aria-label="Loading data">
      {[1, 2, 3, 4].map((item) => (
        <div className="dp-skeleton" key={item} />
      ))}
    </div>
  );
}
function ErrorCard({ error, retry }) {
  return (
    <div className="dp-surface dp-empty" role="alert">
      <CircleAlert size={20} />
      <p>{error.message}</p>
      <button className="dp-button" onClick={retry}>
        Retry
      </button>
    </div>
  );
}
function Countdown({ at }) {
  const [left, setLeft] = useState(() =>
    Math.max(0, +new Date(at) - Date.now()),
  );
  useEffect(() => {
    const update = () => setLeft(Math.max(0, +new Date(at) - Date.now()));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [at]);
  return (
    <span>
      {Math.floor(left / 3_600_000)}h {Math.floor(left / 60_000) % 60}m{" "}
      {Math.floor(left / 1000) % 60}s
    </span>
  );
}

function ReportPage({ section, days, period }) {
  const [downloadError, setDownloadError] = useState("");
  const client = useQueryClient();
  const report = useQuery({
    queryKey: ["report", section, days, period],
    queryFn: ({ signal }) =>
      request(`/report/${section}?${period || "days="+days}`, { signal }),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  useEffect(() => {
    if (report.error?.status === 401) {
      client.removeQueries({ queryKey: ["report"] });
      client.setQueryData(["developer-session"], null);
    }
  }, [report.error, client]);
  const download = async (format, example = false) => {
    setDownloadError("");
    try {
      await request(
        example === 'manifest' ? '/configuration/manifest' : example
          ? "/environment/example"
          : `/report/${section}?${period || "days="+days}&format=${format}`,
        { download: example === "manifest" ? "sgs-configuration.json" : example ? "sgs.env.example" : `sgs-${section}.${format}` },
      );
    } catch (error) {
      setDownloadError(error.message);
    }
  };
  return (
    <motion.div
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.19 }}
      className="dp-stack"
    >
      <div className="dp-page-head">
        <div>
          <h2>{labelFor(section)}</h2>
          {report.data && (
            <p>
              <i
                className={
                  Date.now() - new Date(report.data.updatedAt).getTime() >
                  120_000
                    ? "dp-dot dp-stale"
                    : "dp-dot"
                }
              />
              {"Updated " + show(report.data.updatedAt)}
            </p>
          )}
        </div>
        <div className="dp-toolbar">
          <button
            className="dp-button"
            onClick={() => report.refetch()}
            disabled={report.isFetching}
            aria-label="Refresh report"
          >
            <RefreshCw size={16} /> Refresh
          </button>
          {report.data && (
            <>
              <button className="dp-button" onClick={() => download("json")}>
                <ArrowDownToLine size={16} /> JSON
              </button>
              {report.data.tables?.length > 0 && (
                <button className="dp-button" onClick={() => download("csv")}>
                  <ArrowDownToLine size={16} /> CSV
                </button>
              )}
              {section === "source" && <button className="dp-button" onClick={() => download("json","manifest")}>Configuration manifest</button>}
              {section === "environment" && (
                <button
                  className="dp-button"
                  onClick={() => download("txt", true)}
                >
                  .env.example
                </button>
              )}
            </>
          )}
        </div>
      </div>
      {downloadError && (
        <p className="dp-error" role="alert">
          {downloadError}
        </p>
      )}
      {report.isPending && <Skeleton />}
      {report.error && (
        <ErrorCard error={report.error} retry={report.refetch} />
      )}
      {report.data && (
        <>
          {!!report.data.cards.length && (
            <div className="dp-cards">
              {report.data.cards.map(({ label, value, detail, tone }) => (
                <section className="dp-metric" data-tone={tone} key={label}>
                  <h2>{label}</h2>
                  <strong>{show(value)}</strong>
                  {detail && <p>{detail}</p>}
                  {["Reset", "Next reset"].includes(label) && (
                    <Countdown at={value} />
                  )}
                </section>
              ))}
            </div>
          )}
          {!!report.data.series.length && (
            <ActivityChart title={titles[section]} rows={report.data.series} />
          )}
          {report.data.tables.map((item) => (
            <details className="dp-details" key={item.title}>
              <summary>{item.title} <small>({item.rows.length})</small></summary>
              <DataTable {...item}/>
            </details>
          ))}
          {section === "security" && <SessionControls />}
          {section === "notifications" && (
            <AlertControls rows={report.data.tables[0]?.rows || []} />
          )}
          {!!report.data.notices.length && (
            <section className="dp-surface dp-notes-small">
              {report.data.notices.map((info) => (
                <p key={info}>{info}</p>
              ))}
            </section>
          )}
          {!!report.data.links.length && (
            <div className="dp-links">
              {report.data.links.map(({ label, href }) => (
                <a
                  key={href}
                  className="dp-button"
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                >
                  {label} <ArrowRight size={16} />
                </a>
              ))}
            </div>
          )}
        </>
      )}
    </motion.div>
  );
}

function SessionControls() {
  const session = useOutletContext();
  const query = useQuery({
    queryKey: ["sessions"],
    queryFn: () => request("/sessions"),
  });
  const [reauth, setReauth] = useState(false);
  const [status, setStatus] = useState("");
  const act = useMutationRequest(session);
  const revoke = async () => {
    await act("/sessions/revoke", {});
    setStatus("Other developer sessions were revoked.");
    await query.refetch();
  };
  return (
    <section className="dp-surface dp-settings">
      <h2>Developer sessions</h2>
      <p>Confirm with your developer password to revoke other sessions.</p>
      <ul>
        {query.data?.sessions.map((item) => (
          <li key={item.publicId}>
            {item.publicId === query.data.current
              ? "Current session"
              : "Session"}{" "}
            · {show(item.createdAt)} · expires {show(item.expiresAt)}
          </li>
        ))}
      </ul>
      <button
        className="dp-button"
        onClick={async () => {
          try {
            await revoke();
          } catch (error) {
            if (error.status === 403) setReauth(true);
            else setStatus(error.message);
          }
        }}
      >
        Revoke other sessions
      </button>
      {reauth && (
        <Credentials
          reauth
          submit={async (data) => {
            await act("/reauthenticate", data);
            await revoke();
            setReauth(false);
          }}
        />
      )}
      {status && <p role="status">{status}</p>}
    </section>
  );
}

function Logs() {
  const [index, setIndex] = useState(0);
  const [q, setQ] = useState("");
  const [draft, setDraft] = useState("");
  const [severity, setSeverity] = useState("");
  const [days, setDays] = useState("7");
  const [error, setError] = useState("");
  const session = useOutletContext();
  const act = useMutationRequest(session);
  const params = new URLSearchParams({ page: index + 1, q, severity, days });
  const query = useQuery({
    queryKey: ["logs", params.toString()],
    queryFn: () => request("/logs?" + params),
  });
  return (
    <div className="dp-stack">
      <h1>Event logs</h1>
      <form
        className="dp-toolbar"
        onSubmit={(event) => {
          event.preventDefault();
          setQ(draft);
          setIndex(0);
        }}
      >
        <input
          aria-label="Find logs"
          placeholder="Event name or request ID"
          maxLength={50}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <select
          aria-label="Severity"
          value={severity}
          onChange={(event) => {
            setSeverity(event.target.value);
            setIndex(0);
          }}
        >
          <option value="">All severities</option>
          <option>info</option>
          <option>warning</option>
          <option>error</option>
        </select>
        <select
          aria-label="Event range"
          value={days}
          onChange={(event) => {
            setDays(event.target.value);
            setIndex(0);
          }}
        >
          <option value="1">24 hours</option>
          <option value="7">7 days</option>
          <option value="30">30 days</option>
        </select>
        <button className="dp-button">Search</button>
        {["csv", "json"].map((format) => (
          <button
            className="dp-button"
            type="button"
            key={format}
            onClick={async () => {
              try {
                await request("/logs?" + params + "&format=" + format, {
                  download: "sgs-logs." + format,
                });
              } catch (problem) {
                setError(problem.message);
              }
            }}
          >
            {format.toUpperCase()}
          </button>
        ))}
      </form>
      {error && (
        <p className="dp-error" role="alert">
          {error}
        </p>
      )}
      {query.isPending && <Skeleton />}
      {query.error && <ErrorCard error={query.error} retry={query.refetch} />}
      {query.data && (
        <>
          <DataTable
            title="Sanitized events"
            columns={[
              "Last occurrence",
              "Source",
              "Event",
              "Severity",
              "Count",
              "Request ID",
              "Resolution",
            ]}
            rows={query.data.items.map((item) => [
              item.updatedAt,
              item.source,
              item.category,
              item.severity,
              item.count,
              item.requestId,
              item.resolved ? (
                "Resolved"
              ) : (
                <button
                  className="dp-button"
                  onClick={async () => {
                    try {
                      await act("/logs/resolve", { id: item.id });
                      await query.refetch();
                    } catch (problem) {
                      setError(problem.message);
                    }
                  }}
                >
                  Resolve
                </button>
              ),
            ])}
          />
          <Pagination
            index={index}
            setIndex={setIndex}
            more={query.data.more}
          />
        </>
      )}
    </div>
  );
}

function Notes() {
  const session = useOutletContext();
  const act = useMutationRequest(session);
  const query = useQuery({
    queryKey: ["notes"],
    queryFn: () => request("/notes"),
  });
  const [draft, setDraft] = useState({ title: "", content: "" });
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef(null);
  return (
    <div className="dp-stack">
      <h1>Developer notes</h1>
      <div className="dp-note-layout">
        <section className="dp-surface dp-settings">
          <h2>Saved notes</h2>
          <button
            className="dp-button"
            onClick={() => {
              setDraft({ title: "", content: "" });
              setStatus("");
              input.current.focus();
            }}
          >
            New note
          </button>
          {query.error && (
            <ErrorCard error={query.error} retry={query.refetch} />
          )}
          {!query.isPending && !query.data?.length && <p>No saved notes.</p>}
          {query.data?.map((item) => (
            <button
              key={item._id}
              className="dp-note-item"
              onClick={() => {
                setDraft(item);
                setStatus("");
              }}
            >
              <strong>{item.title}</strong>
              <small>{show(item.updatedAt)}</small>
            </button>
          ))}
        </section>
        <form
          className="dp-surface dp-form dp-settings"
          onSubmit={async (event) => {
            event.preventDefault();
            setBusy(true);
            setStatus("");
            try {
              const saved = await act(
                "/notes" + (draft._id ? "/" + draft._id : ""),
                { title: draft.title, content: draft.content },
                draft._id ? "PUT" : "POST",
              );
              setDraft(saved);
              setStatus("Saved");
              await query.refetch();
            } catch (error) {
              setStatus(error.message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <h2>{draft._id ? "Edit note" : "Create note"}</h2>
          <label>
            Title
            <input
              ref={input}
              required
              placeholder="Backup verification checklist"
              value={draft.title}
              maxLength={100}
              onChange={(event) =>
                setDraft({ ...draft, title: event.target.value })
              }
            />
          </label>
          <label>
            Markdown
            <textarea
              placeholder="Write technical notes here…"
              rows={12}
              value={draft.content}
              maxLength={12000}
              onChange={(event) =>
                setDraft({ ...draft, content: event.target.value })
              }
            />
          </label>
          <div className="dp-toolbar">
            <button className="dp-primary" disabled={busy}>
              Save note
            </button>
            {draft._id && (
              <button
                className="dp-button"
                type="button"
                onClick={async () => {
                  try {
                    await request(`/notes/${draft._id}/export`, {
                      download: "sgs-note.md",
                    });
                  } catch (error) {
                    setStatus(error.message);
                  }
                }}
              >
                Download Markdown
              </button>
            )}
          </div>
          {status && <p role="status">{status}</p>}
        </form>
      </div>
    </div>
  );
}

function AlertControls({ rows }) {
  const [threshold, setThreshold] = usePreference("alert-threshold", "90");
  const [permission, setPermission] = useState(
    () => window.Notification?.permission || "unsupported",
  );
  useEffect(() => {
    if (permission !== "granted" || document.hidden) return;
    for (const [metric, value] of rows) {
      if (
        !metric.includes("AI") &&
        !metric.includes("YouTube") &&
        !(metric.includes("errors") && value >= 5)
      )
        continue;
      if (!metric.includes("errors") && value < Number(threshold)) continue;
      const name = "alert-" + metric;
      if (Date.now() - Number(readPreference(name, "0")) < 3_600_000) continue;
      try {
        new Notification("SGS Developer alert", {
          body: `${metric} reached ${value}%.`,
        });
        localStorage.setItem("sgs-developer-" + name, String(Date.now()));
      } catch {
        /* Browser notifications are optional. */
      }
    }
  }, [permission, rows, threshold]);
  return (
    <div className="dp-surface dp-settings">
      <h2>Browser notifications</h2>
      <div className="dp-toolbar">
        <select
          aria-label="Quota warning threshold"
          value={threshold}
          onChange={(event) => setThreshold(event.target.value)}
        >
          {[50, 75, 90, 100].map((value) => (
            <option key={value} value={value}>
              {value}% quota
            </option>
          ))}
        </select>
        <button
          className="dp-button"
          disabled={permission === "unsupported" || permission === "granted"}
          onClick={async () =>
            setPermission(await Notification.requestPermission())
          }
        >
          {permission === "granted"
            ? "Notifications enabled"
            : "Enable notifications"}
        </button>
      </div>
    </div>
  );
}
function Preferences() {
  return <section className="dp-surface dp-settings"><h2>Dashboard refresh</h2>
    <p>Reports refresh on demand. Use the refresh controls when you need current measurements.</p>
  </section>;
}

function CreateStaffAccount({ adminOnly = false }) {
  const session = useOutletContext();
  const act = useMutationRequest(session);
  const client = useQueryClient();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [formVersion, setFormVersion] = useState(0);
  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    setError("");
    setMessage("");
    setPending(true);
    try {
      const account = await act("/login-accounts/" + (adminOnly ? "admin" : "staff"), data);
      setFormVersion(value => value + 1);
      setMessage(account.role + " account created. It can now sign in from the staff login page.");
      await client.invalidateQueries({ queryKey: ["developer-login-accounts", "staff"] });
    } catch (failure) {
      form.elements.namedItem("developerPassword").value = "";
      setError(failure.message);
    } finally {
      setPending(false);
    }
  }

  return <form key={formVersion} className="dp-form dp-account-edit" onSubmit={submit}>
    <label>Full name
      <input name="name" autoComplete="off" placeholder="Priya Sharma" required maxLength={120} disabled={pending}/>
    </label>
    <label>Login email
      <input type="email" name="email" autoComplete="off" placeholder="staff@example.com" required maxLength={254} disabled={pending}/>
    </label>
    {adminOnly ? <p>Role <strong>Admin</strong></p> : <label>Role
      <select name="role" aria-label="Role" disabled={pending} defaultValue="Admin">
        <option>Admin</option>
        <option>Cashier</option>
        <option>Inventory Manager</option>
      </select>
    </label>}
    <PasswordField label="Account password" autoComplete="new-password" disabled={pending}/>
    <PasswordField label="Developer password" name="developerPassword" disabled={pending}/>
    {error && <p className="dp-error" role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    <button className="dp-button dp-primary" disabled={pending}>{pending ? "Creating…" : "Create account"}</button>
  </form>;
}

function ChangeLoginDetails() {
  const session = useOutletContext();
  const act = useMutationRequest(session);
  const client = useQueryClient();
  const [portal, setPortal] = useState("staff");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [account, setAccount] = useState(null);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [formVersion, setFormVersion] = useState(0);
  const website = portal === "website";
  const listing = useQuery({
    queryKey: ["developer-login-accounts", portal, filter],
    queryFn: ({ signal }) => request("/login-accounts?" + new URLSearchParams({ portal, q: filter }), { signal }),
    enabled: !website || filter.length >= 3,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  useEffect(() => {
    if (listing.error?.status === 401) client.setQueryData(["developer-session"], null);
  }, [listing.error, client]);

  function choose(next) {
    setAccount(next);
    setEmail(next?.email || "");
    setPhone(next?.phone || "");
    setMessage("");
    setError("");
  }

  async function save(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const changes = {};
    if (email.trim() !== account.email) changes.email = email.trim();
    if (website && phone.trim() !== account.phone) changes.phone = phone.trim();
    if (account.passwordLogin && values.get("password")) changes.password = values.get("password");
    setError("");
    setMessage("");
    if (!Object.keys(changes).length) {
      setMessage("No changes to save.");
      return;
    }
    setPending(true);
    try {
      const saved = await act("/login-accounts/" + portal + "/" + account.id, {
        ...changes, developerPassword: values.get("developerPassword"),
      }, "PUT");
      choose(saved);
      setFormVersion(value => value + 1);
      setMessage("Login settings saved.");
      await client.invalidateQueries({ queryKey: ["developer-login-accounts"] });
    } catch (failure) {
      form.elements.namedItem("developerPassword").value = "";
      setError(failure.message);
    } finally {
      setPending(false);
    }
  }

  const items = listing.data?.items || [];
  const choices = account && !items.some(item => item.id === account.id) ? [account, ...items] : items;
  return <>
    <label>Portal
      <select aria-label="Portal" value={portal} disabled={pending} onChange={event => {
        setPortal(event.target.value);
        setSearch("");
        setFilter("");
        choose(null);
      }}>
        <option value="staff">Admin panel</option>
        <option value="website">Website customers</option>
      </select>
    </label>
    <form className="dp-account-search" onSubmit={event => {
      event.preventDefault();
      choose(null);
      setFilter(search.trim());
    }}>
      <label>Find an account
        <input type="search" value={search} onChange={event => setSearch(event.target.value)}
          placeholder={website ? "Name, email or mobile number" : "Name or email"} maxLength={100} disabled={pending}/>
      </label>
      <button className="dp-button" disabled={pending || (website && search.trim().length < 3)}>
        <Search size={16} aria-hidden="true"/> Search
      </button>
    </form>
    {listing.isFetching && <p role="status">Looking up accounts…</p>}
    {listing.error && <p className="dp-error" role="alert">{listing.error.message}</p>}
    {listing.isSuccess && !choices.length && <p role="status">No matching login accounts.</p>}
    {listing.data?.more && <p>Refine your search to find more accounts.</p>}
    {choices.length > 0 && <label>Account
      <select aria-label="Account" value={account?.id || ""} disabled={pending} onChange={event => choose(choices.find(item => item.id === event.target.value) || null)}>
        <option value="">Choose an account</option>
        {choices.map(item => <option key={item.id} value={item.id}>
          {item.name} · {website ? item.phone || item.email : item.email + " · " + item.role}
        </option>)}
      </select>
    </label>}
    {account && <form className="dp-form dp-account-edit" onSubmit={save} key={account.id + ":" + formVersion}>
      <label>{account.passwordLogin ? "Login email" : "Contact email"}
        <input type="email" value={email} onChange={event => setEmail(event.target.value)}
          placeholder="name@example.com" maxLength={254} required={account.passwordLogin} disabled={pending}/>
      </label>
      {website && <label>Login mobile number
        <input type="tel" value={phone} onChange={event => setPhone(event.target.value)}
          placeholder="+91 98765 43210" maxLength={30} disabled={pending}/>
      </label>}
      {account.passwordLogin && <PasswordField label="New password (optional)" autoComplete="new-password" required={false} disabled={pending}/>}
      <PasswordField label="Developer password" name="developerPassword" disabled={pending}/>
      <p>Confirm with your developer password. Changing a login detail signs the selected account out of its existing sessions.</p>
      {error && <p className="dp-error" role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      <button className="dp-button dp-primary" disabled={pending}>{pending ? "Saving…" : "Save changes"}</button>
    </form>}
  </>;
}

function LoginSettings() {
  const adminOnly=isAdminCreation(useLocation().search);
  const [mode,setMode]=useState("change");
  if(adminOnly)return <div className="dp-surface dp-settings dp-login-settings">
    <h2>Create admin account</h2>
    <CreateStaffAccount adminOnly/>
    <Link to="/developer#login-settings">Manage login accounts</Link>
  </div>;

  return <div className="dp-surface dp-settings dp-login-settings">
    <h2>Login settings</h2>
    <div className="dp-login-modes" role="group" aria-label="Login settings actions">
      <button type="button" className="dp-button" aria-pressed={mode==="change"} onClick={()=>setMode("change")}>Change login details</button>
      <button type="button" className="dp-button" aria-pressed={mode==="create"} onClick={()=>setMode("create")}>Create account</button>
    </div>
    {mode==="create" ? <section className="dp-settings" aria-label="New staff account"><CreateStaffAccount/></section> : <ChangeLoginDetails/>}
  </div>;
}

function ServiceMeter({metric}) {
  const known=Number.isFinite(metric.used)&&Number.isFinite(metric.limit)&&metric.limit>0;
  const percent=known?Math.round(100*metric.used/metric.limit):null;
  const tone=percent>=100?'blocked':percent>=90?'critical':percent>=75?'warning':percent>=50?'watch':'healthy';
  return <div className="dp-meter">
    <div><strong>{metric.metricName}</strong><span>{show(metric.used)} / {show(metric.limit)} {metric.quotaUnit}</span></div>
    {known&&<progress data-tone={tone} max={100} value={Math.min(100,percent)} aria-label={metric.metricName+' usage'}/>}
    <small>{metric.measurementSource}{known?' · '+percent+'% · '+show(metric.remaining)+' remaining':''}</small>
    {metric.resetAt&&<small>{metric.resetPeriod} · {/^\d{4}-\d{2}-\d{2}$/.test(metric.resetAt)?metric.resetAt:show(metric.resetAt)}
      {!/^\d{4}-\d{2}-\d{2}$/.test(metric.resetAt)&&<Countdown at={metric.resetAt}/>}</small>}
  </div>;
}

function ServiceQuotas({days}) {
  const registry=useQuery({queryKey:['developer-services'],queryFn:({signal})=>request('/services',{signal}),
    refetchOnWindowFocus:false,refetchOnReconnect:false});
  const [error,setError]=useState('');
  const client=useQueryClient();
  useEffect(()=>{
    if(registry.error?.status===401)client.setQueryData(['developer-session'],null);
  },[registry.error,client]);
  return <div className="dp-stack">
    <div className="dp-page-head"><div><h2>API hits and quotas</h2>{registry.data&&<p>Updated {show(registry.data.updatedAt)}</p>}</div>
      <div className="dp-toolbar">
        <button className="dp-button" onClick={()=>registry.refetch()} disabled={registry.isFetching}><RefreshCw size={16}/>Refresh</button>
        {['json','csv'].map(format=><button key={format} className="dp-button" onClick={async()=>{
          try {setError('');await request('/report/quotas?days='+days+'&format='+format,{download:'sgs-quotas.'+format});}
          catch(failure){setError(failure.message);}
        }}><ArrowDownToLine size={16}/>{format.toUpperCase()}</button>)}
      </div>
    </div>
    {error&&<p className="dp-error" role="alert">{error}</p>}
    {registry.isPending&&<Skeleton/>}
    {registry.error&&<ErrorCard error={registry.error} retry={registry.refetch}/>}
    {registry.data&&<details className="dp-details">
      <summary>Compare API usage and quotas</summary>
      <DataTable title="Provider usage across services"
        columns={['Service','Provider','Plan','Status','Today','Period calls','Success','Failure','Metric','Used','Limit','Remaining','Unit','Reset','Mean ms','Cache hits','Measurement']}
        rows={registry.data.services.flatMap(service=>(service.quotas.length?service.quotas:[{}]).map(metric=>[
          service.serviceName,service.provider,service.plan,service.status,service.today,service.month,service.successful,service.failed,
          metric.metricName,metric.used,metric.limit,metric.remaining,metric.quotaUnit,metric.resetAt,service.meanMs,service.cacheHits,
          metric.measurementSource||service.measurementSource,
        ]))}/>
    </details>}
    {registry.data&&<div className="dp-service-grid">
      {registry.data.services.map(service=><article className="dp-surface dp-service" key={service.serviceId}>
        <div><h3>{service.serviceName}</h3><p>{service.provider} · {service.status}</p></div>
        {service.quotas.length?service.quotas.map(metric=><ServiceMeter key={metric.metricName} metric={metric}/>):<p>{service.measurementSource}</p>}
        <details><summary>Usage details</summary>
          <dl>{[['Plan',service.plan],['Model',service.model],['Requests today',service.today],['Period requests',service.month],
            ['Successful',service.successful],['Failed',service.failed],['Local cache hits',service.cacheHits],['Cache misses',service.cacheMisses],['Cache period',service.localCachePeriod],
            ['Provider cache hits',service.providerCached],['Reported billable',service.billable],['Input tokens',service.input],['Output tokens',service.output],
            ['Rate limits',service.rateLimits],['Timeouts',service.timeouts],['Hourly throughput',service.hourlyLimit],['Mean latency (ms)',service.meanMs],
            ['Last success',service.lastSuccess],['Last failure',service.lastFailure],['Provider measurement',service.lastMeasured],['Measurement source',service.measurementSource]]
            .map(([key,value])=><div key={key}><dt>{key}</dt><dd>{show(value)}</dd></div>)}</dl>
        </details>
        <a className="dp-button" href={service.dashboard} target="_blank" rel="noopener noreferrer">Provider dashboard <ArrowRight size={14}/></a>
      </article>)}
    </div>}
  </div>;
}

function HealthCheck() {
  const session=useOutletContext();
  const act=useMutationRequest(session);
  const client=useQueryClient();
  const state=useQuery({queryKey:['server-monitor'],queryFn:({signal})=>request('/server/monitor',{signal}),
    staleTime:60_000,refetchOnWindowFocus:false,retry:false});
  const info=state.data;
  const [result,setResult]=useState(null);
  const [pending,setPending]=useState('');
  const [error,setError]=useState('');
  const names=[['instanceHours','Free instance hours','h',750],['bandwidthGB','Outbound bandwidth','GB',null],['pipelineMinutes','Starter pipeline minutes','min',500]];
  const update=async(path,body,operation)=>{
    setPending(operation);setError('');
    try{
      const response=await act(path,body);
      if(operation==='check'){
        setResult(response);
        await state.refetch();
      }else client.setQueryData(['server-monitor'],response);
    }catch(problem){setError(problem.message);}
    finally{setPending('');}
  };
  return <section className="dp-surface dp-monitor" aria-label="Server monitoring controls">
    <div className="dp-page-head">
      <div><h2>Backend API monitoring</h2><p>Render management checks · storefront health pings stay off</p></div>
      <button className="dp-button dp-monitor-switch" type="button" role="switch" aria-label="Automatic server monitoring"
        aria-checked={Boolean(info?.enabled)} disabled={!info?.connected||Boolean(pending)||!info.enabled&&Boolean(info.enableBlocked)}
        onClick={()=>update('/server/monitor',{enabled:!info.enabled},'toggle')}>
        <span aria-hidden="true" className="dp-switch-track"><i/></span> {info?.enabled?'ON':'OFF'}
      </button>
    </div>
    <p>Interval: 1 hour when enabled. The 10-minute app check is unavailable because it would prevent the free service from sleeping.</p>
    {state.isPending&&<p role="status">Loading monitoring settings…</p>}
    {state.error&&<ErrorCard error={state.error} retry={state.refetch}/>}
    {info&&!info.connected&&<p>Cloudflare storage is disconnected. The switch becomes available when the independent Worker is connected.</p>}
    {info?.connected&&(info.reason||info.enableBlocked)&&<p role="status">{info.reason||info.enableBlocked}</p>}
    <div className="dp-toolbar">
      <button className="dp-button" disabled={Boolean(pending)} onClick={()=>update('/server/check',{},'check')}><Activity size={16}/>{pending==='check'?'Checking…':'Check Now'}</button>
      <button className="dp-button" disabled={state.isFetching} onClick={()=>state.refetch()}><RefreshCw size={16}/>Refresh saved status</button>
      <a className="dp-button" href="https://dashboard.render.com/" target="_blank" rel="noopener noreferrer">Render Billing <ArrowRight size={16}/></a>
    </div>
    {error&&<p className="dp-error" role="alert">{error}</p>}
    {result&&<p role="status">{result.status} · {result.latencyMs} ms · {show(result.checkedAt)}</p>}
    <div className="dp-monitor-totals">
      {[['Automatic management hits',info?.automatic],['Automatic successes',info?.success],['Automatic failures',info?.failed],['Manual hits',info?.manual],
        ['Scheduled storefront hits',info?.scheduledAppHits??0],['Last request',info?.lastAt],['Next scheduled request',info?.enabled?new Date(info.nextAt).toISOString():null]]
        .map(([label,value])=><div key={label}><small>{label}</small><strong>{show(value)}</strong></div>)}
    </div>
    <div className="dp-monitor-usage">
      {names.map(([id,label,unit,published])=>{
        const row=info?.usage?.[id];
        return <ServiceMeter key={id} metric={{
          metricName:label,quotaUnit:unit,used:row?.used,limit:row?.limit??published,
          remaining:row?Math.max(0,row.limit-row.used):null,
          measurementSource:row?'Render Billing snapshot · '+show(info.usage.observedAt):published?'Published Free/Hobby allowance · workspace usage unavailable':'Workspace usage and allowance unavailable',
        }}/>;
      })}
    </div>
    {info?.connected&&<details className="dp-details">
      <summary>Update Render Billing snapshot</summary>
      <form className="dp-monitor-usage-form" onSubmit={event=>{
        event.preventDefault();
        const values=new FormData(event.currentTarget);
        const observedAt=new Date(String(values.get('observedAt'))).toISOString();
        const payload={observedAt};
        for(const [key] of names)payload[key]={used:Number(values.get(key+'Used')),limit:Number(values.get(key+'Limit'))};
        void update('/server/usage',payload,'usage');
      }}>
        <p>Copy all three figures from your Render Billing dashboard. At 90% usage or after a snapshot expires, the schedule turns off and requires manual reactivation.</p>
        <label>When you checked Render Billing<input type="datetime-local" name="observedAt" required/></label>
        {names.map(([key,label])=><fieldset key={key}><legend>{label}</legend>
          <label>Used<input type="number" name={key+'Used'} step="any" min="0" required defaultValue={info.usage?.[key]?.used}/></label>
          <label>Limit<input type="number" name={key+'Limit'} step="any" min=".001" required defaultValue={info.usage?.[key]?.limit}/></label>
        </fieldset>)}
        <button className="dp-button" type="submit" disabled={Boolean(pending)}>Save snapshot</button>
      </form>
    </details>}
    {info?.history?.length>0&&<details className="dp-details"><summary>Request history</summary>
      <DataTable title="Recent requests" columns={['Time','Type','Result','Hits']} rows={info.history.map(item=>[item.at,item.kind,item.status,item.count??1])}/>
    </details>}
  </section>;
}


function CreativeMetrics() {
  const metrics = useQuery({queryKey:['creative-metrics'],queryFn:({signal})=>request('/media/creative',{signal})});
  const size = bytes => (bytes / 1024).toLocaleString('en-IN', { maximumFractionDigits: 1 }) + ' KB';
  const data = metrics.data;
  const rows = data ? [
    ['Saved assets', data.assets], ['Saved designs', data.designs], ['Approved campaigns active now', data.activeCampaigns],
    ['Local poster exports recorded', data.posterExports], ['Enhanced image exports recorded', data.enhancementExports],
    ['Assets optimized on upload', data.assets], ['Original images retained', size(data.originalBytes)],
    ['Optimized renditions stored', size(data.optimizedBytes)], ['Failed exports recorded', data.exportErrors],
    ['Media upload errors recorded', data.mediaErrors], ['Last recorded export', data.lastExport ? show(data.lastExport) : 'None recorded'],
    ['Canva workflow', 'Manual export and import'], ['Application requests to Canva', data.canva.applicationRequests],
    ['Canva allowance', 'View in Canva billing'], ['Delivery estimate', 'Depends on the responsive rendition a device loads'],
  ] : [];
  return <article className="dp-card">
    <h2>Creative Studio</h2>
    <p>Store records and export events reported by the editor. Frontend loading timings appear under Performance.</p>
    {metrics.isPending && <Skeleton/>}
    {metrics.error && <ErrorCard error={metrics.error} retry={metrics.refetch}/>}
    {data && <dl className="dp-creative-metrics">
      {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>}
  </article>;
}

function ApplicationReleases() {
  const customer = useQuery({ queryKey: ['customer-app-release'], queryFn: async ({ signal }) => {
    const response = await fetch('/app-release.json', { signal, cache: 'no-store' });
    if (!response.ok) throw new Error('Customer release is unavailable.');
    return response.json();
  } });
  const admin = useQuery({ queryKey: ['private-admin-app-release'], queryFn: () => request('/admin-application/release') });
  const customerPath = customer.data?.downloadUrl;
  const customerHref = typeof customerPath === 'string' && /^\/downloads\/[a-z0-9.-]+\.apk$/i.test(customerPath) ? customerPath : '';
  const adminReady = admin.data?.status === 'ready';
  return <div className="dp-stack"><h2>Application releases</h2>
    {[[customer, 'Surya General Store', customerHref, 'Download Customer APK', '/media/surya-icon-192.png'],
      [admin, 'Surya Store Admin', adminReady ? '/api/developer/admin-application/release/apk' : '', 'Download Admin APK', adminAppIcon]].map(([query,title,href,label,icon]) => {
      const release = query.data;
      return <article className="dp-card" key={title}>
        <h3 className="dp-release-title"><img src={icon} alt="" width="38" height="38"/>{title}</h3>
        {query.isPending ? <Skeleton /> : query.error ? <ErrorCard error={query.error} retry={query.refetch} /> : <>
          <p>{href ? `Published · v${release.versionName} · build ${release.versionCode} · ${(release.fileSizeBytes / 1048576).toFixed(2)} MiB` : 'Release pending'}</p>
          {href && <>
            <p>{release.releaseDate} · {release.minAndroid || `Android API ${release.minimumSdk}+`}</p>
            <p className="break-all">SHA-256 {release.sha256}</p>
            <ul>{(release.notes || release.changelog || []).map(line => <li key={line}>{line}</li>)}</ul>
            <ApkDownloadButton href={href} label={label} className="dp-button" icon={ArrowDownToLine}/>
          </>}
          {href && query === customer && <div className="dp-release-actions">
            <button type="button" className="dp-button" onClick={() => void navigator.clipboard.writeText(new URL(href, location.origin).href)}>Copy public link</button>
            <a href="https://support.apple.com/guide/iphone/bookmark-a-website-iph42ab2f3a7/ios" target="_blank" rel="noreferrer">iPhone Safari guide</a>
            <a href="https://support.apple.com/guide/ipad/ipad8f1f7a29/ipados" target="_blank" rel="noreferrer">iPad Safari guide</a>
          </div>}
        </>}
      </article>;
    })}
  </div>;
}

function DashboardSection({section,eager,days,period}) {
  const anchor=useRef(null);
  const [started,setStarted]=useState(eager);
  useEffect(()=>{
    if(!('IntersectionObserver' in window)){setStarted(true);return;}
    const observer=new IntersectionObserver(([entry])=>{
      if(entry.isIntersecting)setStarted(true);
    },{rootMargin:'240px'});
    observer.observe(anchor.current);
    return ()=>observer.disconnect();
  },[]);
  const reportPeriod=['analytics','api-monitor','performance'].includes(section)?period:'';
  return <section id={section} className="dp-dash-section" ref={anchor} aria-label={labelFor(section)}>
    {!started?<details className="dp-details" onToggle={event=>{if(event.currentTarget.open)setStarted(true);}}><summary>{labelFor(section)}</summary></details>
      : section==='application-releases'?<ApplicationReleases/>:section==='logs'?<Logs/>:section==='notes'?<Notes/>:section==='settings'?<Preferences/>:section==='login-settings'?<LoginSettings/>:section==='quotas'?<ServiceQuotas days={days}/>
      : <>{section==='server'&&<HealthCheck/>}<ReportPage section={section} days={days} period={reportPeriod}/>{section==='media'&&<CreativeMetrics/>}</>}
  </section>;
}

function Dashboard() {
  const location=useLocation();
  const client=useQueryClient();
  const [range,setRange]=useState('7');
  const [from,setFrom]=useState('');
  const [to,setTo]=useState('');
  const days=['1','7','30'].includes(range)?range:'7';
  const period=range==='custom'?(from&&to&&from<=to?new URLSearchParams({days,from,to}).toString():'')
    : ['today','yesterday','month'].includes(range)?new URLSearchParams({days,range}).toString():'';
  useEffect(()=>{
    if(!location.hash)return;
    const target=document.getElementById(location.hash.slice(1));
    target?.scrollIntoView({block:'start'});
  },[location.hash]);
  return <div className="dp-stack">
    <div className="dp-page-head dp-unified-title">
      <div><h1>Developer Control Center</h1><p>Surya General Store</p></div>
      <div className="dp-toolbar">
        <select aria-label="Dashboard date range" value={range} onChange={event=>setRange(event.target.value)}>
          <option value="today">Today</option><option value="yesterday">Yesterday</option>
          <option value="7">Last 7 days</option><option value="30">Last 30 days</option>
          <option value="month">Current month</option><option value="custom">Custom range</option>
        </select>
        {range==='custom'&&<><input aria-label="From date" type="date" value={from} onChange={event=>setFrom(event.target.value)}/>
          <input aria-label="To date" type="date" value={to} onChange={event=>setTo(event.target.value)}/></>}
        <button className="dp-button" onClick={()=>void client.invalidateQueries({predicate:item=>['report','developer-services','creative-metrics'].includes(item.queryKey[0])})}><RefreshCw size={16}/>Refresh loaded sections</button>
      </div>
    </div>
    {entries.map(([section])=><DashboardSection key={section} section={section}
      eager={['overview','quotas'].includes(section)||location.hash==='#'+section} days={days} period={period}/>)}
  </div>;
}

function LegacySection() {
  const {section}=useParams();
  return <Navigate to={'/developer#'+(labelFor(section)?section:'overview')} replace/>;
}

function Portal() {
  const adminOnly = isAdminCreation(useLocation().search);
  const [theme, setTheme] = usePreference("theme", "dark");
  const toggle = () => setTheme(theme === "dark" ? "light" : "dark");
  const client = useQueryClient();
  const session = useQuery({
    queryKey: ["developer-session"],
    queryFn: async ({ signal }) => {
      try {
        return await request("/session", { signal });
      } catch (error) {
        if (error.status === 404) return { disabled: true };
        if (error.status === 401) return null;
        throw error;
      }
    },
    refetchOnWindowFocus: true,
  });
  const signedIn = session.data?.csrf ? session.data : null;
  useEffect(() => {
    if (!signedIn) return;
    const timer = setTimeout(
      () => {
        client.removeQueries({
          predicate: (query) => query.queryKey[0] !== "developer-session",
        });
        client.setQueryData(["developer-session"], null);
      },
      Math.max(0, +new Date(signedIn.expiresAt) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [signedIn, client]);
  const access = {
    session: signedIn,
    unavailable: !!session.data?.disabled,
    retry: session.refetch,
    theme,
    toggle,
  };
  return (
    <div className="dp-root" data-theme={theme}>
      {session.isPending ? (
        <main className="dp-login" aria-busy="true">
          <Skeleton />
        </main>
      ) : session.error ? (
        <main className="dp-login">
          <ErrorCard error={session.error} retry={session.refetch} />
        </main>
      ) : (
        <Routes>
          <Route path="/developer/login" element={<Login {...access} />} />
          <Route path="/developer/setup" element={<Setup {...access} />} />
          <Route
            path="/developer"
            element={
              signedIn ? (
                <DeveloperLayout
                  session={signedIn}
                  theme={theme}
                  toggle={toggle}
                />
              ) : (
                <Navigate to={adminOnly ? adminAccountLoginPath : "/developer/login"} replace />
              )
            }
          >
            <Route index element={<Dashboard />} />
            <Route path=":section" element={<LegacySection />} />
          </Route>
          <Route path="*" element={<Navigate to="/developer" replace />} />
        </Routes>
      )}
    </div>
  );
}

createRoot(document.getElementById("developer-root")).render(
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <MotionConfig reducedMotion="user">
        <Portal />
      </MotionConfig>
    </BrowserRouter>
  </QueryClientProvider>,
);
