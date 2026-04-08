import Link from "next/link";

const links = [
  { href: "/", label: "Dashboard" },
  { href: "/projects/new", label: "New project" },
  { href: "/prompts", label: "Prompt registry" },
  { href: "/insights", label: "Insights" },
];

export function Nav() {
  return (
    <header className="border-b border-zinc-800 bg-zinc-950">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="font-semibold tracking-tight text-zinc-100">
          Review Sidecar
        </Link>
        <nav className="flex flex-wrap gap-4 text-sm">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="text-zinc-400 transition hover:text-zinc-100"
            >
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
