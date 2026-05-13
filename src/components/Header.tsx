import { Link, useNavigate } from "@tanstack/react-router";
import { LogOut, User as UserIcon, Shield, PenSquare, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

const NAV_LINKS = [
  { to: "/", label: "Home" },
  { to: "/subjects", label: "Subjects" },
  { to: "/notes", label: "Notes" },
  { to: "/timer", label: "Timer" },
  { to: "/contributers", label: "Contributers" },
  { to: "/suggestions", label: "Suggestions" },
];

export function Header() {
  const { user, profile, isAdmin, isContributor, signOut } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const initials = (profile?.display_name || user?.email || "U")
    .split(" ")
    .map((s) => s[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 shrink-0">
            <span className="font-display text-lg font-semibold tracking-tight">HistoryHub</span>
          </Link>

          {/* Desktop nav — centered */}
          <nav className="hidden md:flex items-center gap-1 absolute left-1/2 -translate-x-1/2">
            {NAV_LINKS.map(({ to, label }) => (
              <Link
                key={to}
                to={to}
                className="px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors rounded-md hover:bg-muted"
                activeProps={{ className: "text-foreground font-semibold" }}
              >
                {label}
              </Link>
            ))}
          </nav>

          {/* Right side */}
          <div className="flex items-center gap-2">
            {user ? (
              <>
                {isContributor && (
                  <Button asChild size="sm" className="hidden sm:inline-flex rounded-full h-8">
                    <Link to="/notes/new">
                      <PenSquare className="h-3.5 w-3.5 mr-1" />
                      Write
                    </Link>
                  </Button>
                )}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="rounded-full ring-2 ring-transparent hover:ring-border transition-all">
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={profile?.avatar_url ?? undefined} />
                        <AvatarFallback className="bg-foreground text-background text-xs font-semibold">
                          {initials}
                        </AvatarFallback>
                      </Avatar>
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel>
                      <div className="font-medium">{profile?.display_name || "User"}</div>
                      <div className="text-xs text-muted-foreground truncate font-normal">
                        {user.email}
                      </div>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => navigate({ to: "/profile" })}>
                      <UserIcon className="h-4 w-4 mr-2" />
                      Profile
                    </DropdownMenuItem>
                    {isContributor && (
                      <DropdownMenuItem onClick={() => navigate({ to: "/my-notes" })}>
                        <PenSquare className="h-4 w-4 mr-2" />
                        My Notes
                      </DropdownMenuItem>
                    )}
                    {isAdmin && (
                      <DropdownMenuItem onClick={() => navigate({ to: "/admin" })}>
                        <Shield className="h-4 w-4 mr-2" />
                        Admin Panel
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={signOut}>
                      <LogOut className="h-4 w-4 mr-2" />
                      Sign out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
                  <Link to="/login">Log in</Link>
                </Button>
                <Button asChild size="sm" className="rounded-full h-8">
                  <Link to="/signup">Get started</Link>
                </Button>
              </>
            )}

            {/* Hamburger — mobile only */}
            <button
              className="md:hidden p-2 -mr-2 rounded-lg hover:bg-muted transition-colors"
              onClick={() => setOpen(!open)}
              aria-label="Menu"
            >
              <div className="relative h-5 w-5">
                <span
                  className={`absolute left-0 top-1 h-0.5 w-5 bg-foreground rounded-full transition-all duration-300 ${open ? "rotate-45 top-2.5" : ""}`}
                />
                <span
                  className={`absolute left-0 top-2.5 h-0.5 w-5 bg-foreground rounded-full transition-all duration-300 ${open ? "opacity-0 translate-x-2" : ""}`}
                />
                <span
                  className={`absolute left-0 top-4 h-0.5 w-5 bg-foreground rounded-full transition-all duration-300 ${open ? "-rotate-45 top-2.5" : ""}`}
                />
              </div>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile menu — full screen overlay */}
      <div
        className={`fixed inset-0 z-30 md:hidden transition-all duration-300 ${open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"}`}
      >
        {/* Backdrop */}
        <div
          className="absolute inset-0 bg-background/60 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        />

        {/* Panel slides in from top */}
        <div
          className={`absolute top-14 left-0 right-0 bg-background border-b shadow-xl transition-all duration-300 ease-out ${open ? "translate-y-0 opacity-100" : "-translate-y-4 opacity-0"}`}
        >
          <nav className="flex flex-col px-4 py-6 gap-1">
            {NAV_LINKS.map(({ to, label }) => (
              <Link
                key={to}
                to={to}
                className="text-2xl font-display font-bold tracking-tight py-3 px-2 rounded-xl hover:bg-muted transition-colors text-center text-muted-foreground hover:text-foreground"
                activeProps={{ className: "text-foreground" }}
                onClick={() => setOpen(false)}
              >
                {label}
              </Link>
            ))}

            {isContributor && (
              <>
                <div className="h-px bg-border my-3" />
                <Link
                  to="/notes/new"
                  className="text-center py-3 px-4 rounded-xl bg-foreground text-background font-semibold text-sm transition-opacity hover:opacity-80"
                  onClick={() => setOpen(false)}
                >
                  <PenSquare className="h-4 w-4 inline mr-2 -mt-0.5" />
                  Write a note
                </Link>
              </>
            )}

            {!user && (
              <>
                <div className="h-px bg-border my-3" />
                <div className="flex gap-2">
                  <Button
                    asChild
                    variant="outline"
                    className="flex-1 rounded-full"
                    onClick={() => setOpen(false)}
                  >
                    <Link to="/login">Log in</Link>
                  </Button>
                  <Button asChild className="flex-1 rounded-full" onClick={() => setOpen(false)}>
                    <Link to="/signup">Get started</Link>
                  </Button>
                </div>
              </>
            )}
          </nav>
        </div>
      </div>
    </>
  );
}
