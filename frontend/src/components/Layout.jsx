import { Link, useLocation } from "wouter";
import { useTheme } from "./ThemeProvider";

function NavItem({ href, label, icon }) {
  const [location] = useLocation();
  const active = location === href;
  return (
    <Link href={href}>
      <div className={`flex items-center gap-3 px-4 py-3 rounded cursor-pointer transition-colors ${
        active
          ? "bg-blue-500/10 text-blue-400 border border-blue-500/20"
          : "text-gray-400 hover:bg-white/5 hover:text-white"
      }`}>
        <span className="text-lg">{icon}</span>
        <span className="text-sm font-medium uppercase tracking-wider">{label}</span>
      </div>
    </Link>
  );
}

export function Layout({ children }) {
  const { theme, setTheme } = useTheme();
  return (
    <div className="min-h-screen bg-background flex font-mono">
      {/* Sidebar */}
      <aside className="hidden md:flex w-64 border-r border-border bg-card/50 shrink-0 flex-col">
        <div className="p-6 border-b border-border flex items-center gap-3">
          <div className="bg-blue-500/20 p-2 rounded text-blue-400 text-xl">P</div>
          <span className="font-bold text-xl tracking-tight uppercase text-foreground">PARKFLOW</span>
        </div>
        <nav className="flex-1 p-4 space-y-1">
          <NavItem href="/" label="Dashboard" icon="⬛" />
          <NavItem href="/manage" label="Manage Slots" icon="⚙" />
          <NavItem href="/analytics" label="Analytics" icon="📊" />
        </nav>
        <div className="p-4 border-t border-border">
          <button
            className="w-full flex items-center gap-2 px-4 py-2 rounded border border-border bg-transparent hover:bg-white/5 text-sm text-muted-foreground transition-colors"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          >
            <span>{theme === "dark" ? "☀" : "🌙"}</span>
            Toggle Theme
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-50 border-b border-border bg-card/90 backdrop-blur p-3 flex items-center justify-between">
        <span className="font-bold text-lg tracking-tight uppercase text-blue-400">PARKFLOW</span>
        <div className="flex gap-1">
          <Link href="/"><button className="px-3 py-1 rounded text-xs font-medium uppercase tracking-wider border border-border text-gray-400 hover:text-white">Dash</button></Link>
          <Link href="/manage"><button className="px-3 py-1 rounded text-xs font-medium uppercase tracking-wider border border-border text-gray-400 hover:text-white">Manage</button></Link>
          <Link href="/analytics"><button className="px-3 py-1 rounded text-xs font-medium uppercase tracking-wider border border-border text-gray-400 hover:text-white">Stats</button></Link>
          <button onClick={() => setTheme(theme === "dark" ? "light" : "dark")} className="px-2 py-1 rounded border border-border text-gray-400">
            {theme === "dark" ? "☀" : "🌙"}
          </button>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 md:overflow-auto overflow-x-hidden relative pt-12 md:pt-0">
        <div className="absolute inset-0 pointer-events-none opacity-[0.03] bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:16px_16px]"></div>
        {children}
      </main>
    </div>
  );
}
