import { Link } from "wouter";
import { useUser, useClerk } from "@clerk/react";
import { Button } from "@/components/ui/button";
import { 
  Building2, Calendar, Newspaper, Briefcase, 
  GraduationCap, Trophy, Bell, Users, 
  Gift, MessageSquare, LayoutDashboard, Shield,
  LogOut, Menu
} from "lucide-react";
import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";

function AccountMenu() {
  const { user } = useUser();
  const { signOut } = useClerk();
  const { data: me } = useGetMe({ query: { enabled: !!user, queryKey: getGetMeQueryKey() } });

  if (!user) {
    return (
      <div className="flex items-center gap-4">
        <Link href="/sign-in" className="text-sm font-medium hover:underline underline-offset-4 hidden sm:block">
          Sign In
        </Link>
        <Link href="/sign-up">
          <Button>Sign Up</Button>
        </Link>
      </div>
    );
  }

  const initials = user.firstName && user.lastName 
    ? `${user.firstName[0]}${user.lastName[0]}` 
    : user.primaryEmailAddress?.emailAddress[0].toUpperCase() || "U";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="relative h-10 w-10 rounded-full">
          <Avatar className="h-10 w-10 border border-border">
            <AvatarImage src={user.imageUrl} alt={user.fullName || ""} />
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56" align="end" forceMount>
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-medium leading-none">{user.fullName}</p>
            <p className="text-xs leading-none text-muted-foreground">
              {user.primaryEmailAddress?.emailAddress}
            </p>
            {me?.points !== undefined && (
              <p className="text-xs font-semibold text-green-600 mt-1">
                {me.points} Points
              </p>
            )}
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        
        <Link href="/portal">
          <DropdownMenuItem className="cursor-pointer">
            <LayoutDashboard className="mr-2 h-4 w-4" />
            <span>My Portal</span>
          </DropdownMenuItem>
        </Link>
        
        <Link href="/rewards">
          <DropdownMenuItem className="cursor-pointer">
            <Gift className="mr-2 h-4 w-4" />
            <span>Rewards</span>
          </DropdownMenuItem>
        </Link>

        {me?.role === "business_owner" || me?.role === "admin" ? (
          <Link href="/dashboard">
            <DropdownMenuItem className="cursor-pointer">
              <Building2 className="mr-2 h-4 w-4" />
              <span>Business Dashboard</span>
            </DropdownMenuItem>
          </Link>
        ) : null}

        {me?.role === "admin" && (
          <Link href="/admin">
            <DropdownMenuItem className="cursor-pointer">
              <Shield className="mr-2 h-4 w-4" />
              <span>Admin Panel</span>
            </DropdownMenuItem>
          </Link>
        )}
        
        <DropdownMenuSeparator />
        <DropdownMenuItem 
          className="cursor-pointer text-destructive focus:text-destructive"
          onClick={() => signOut({ redirectUrl: import.meta.env.BASE_URL.replace(/\/$/, "") || "/" })}
        >
          <LogOut className="mr-2 h-4 w-4" />
          <span>Log out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const NAV_LINKS = [
  { href: "/businesses", label: "Directory", icon: Building2 },
  { href: "/events", label: "Events", icon: Calendar },
  { href: "/news", label: "News", icon: Newspaper },
  { href: "/jobs", label: "Jobs", icon: Briefcase },
  { href: "/schools", label: "Schools", icon: GraduationCap },
  { href: "/sports", label: "Sports", icon: Trophy },
  { href: "/groups", label: "Groups", icon: Users },
  { href: "/assistant", label: "AI Assistant", icon: MessageSquare },
];

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-background">
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto flex h-16 items-center justify-between px-4 sm:px-8">
          <div className="flex items-center gap-6">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="md:hidden">
                  <Menu className="h-5 w-5" />
                  <span className="sr-only">Toggle navigation menu</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[300px] sm:w-[400px]">
                <nav className="flex flex-col gap-4 mt-8">
                  <Link href="/" className="flex items-center gap-2 mb-4">
                    <img src={`${import.meta.env.BASE_URL.replace(/\/$/, "")}/logo.png`} alt="Hempstead.co" className="h-8 w-auto" />
                  </Link>
                  {NAV_LINKS.map((link) => (
                    <Link key={link.href} href={link.href} className="flex items-center gap-3 text-lg font-medium text-muted-foreground hover:text-foreground">
                      <link.icon className="h-5 w-5" />
                      {link.label}
                    </Link>
                  ))}
                </nav>
              </SheetContent>
            </Sheet>
            <Link href="/" className="flex items-center gap-2">
              <img src={`${import.meta.env.BASE_URL.replace(/\/$/, "")}/logo.png`} alt="Hempstead.co" className="h-8 w-auto hidden sm:block" />
              <span className="font-display font-bold text-xl tracking-tight sm:hidden text-primary">Hempstead.co</span>
            </Link>
            <nav className="hidden md:flex items-center gap-6">
              {NAV_LINKS.slice(0, 5).map((link) => (
                <Link key={link.href} href={link.href} className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>
          
          <div className="flex items-center gap-4">
            <AccountMenu />
          </div>
        </div>
      </header>

      <main className="flex-1">
        {children}
      </main>

      <footer className="border-t bg-slate-50 py-12 dark:bg-slate-950">
        <div className="container mx-auto px-4 sm:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div className="md:col-span-1">
              <img src={`${import.meta.env.BASE_URL.replace(/\/$/, "")}/logo.png`} alt="Hempstead.co" className="h-10 w-auto mb-4" />
              <p className="text-sm text-muted-foreground">
                One Community. One App. Everything Hempstead.
              </p>
            </div>
            <div>
              <h3 className="font-semibold mb-4 text-foreground">Explore</h3>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><Link href="/businesses" className="hover:text-primary transition-colors">Directory</Link></li>
                <li><Link href="/events" className="hover:text-primary transition-colors">Events</Link></li>
                <li><Link href="/news" className="hover:text-primary transition-colors">News</Link></li>
                <li><Link href="/jobs" className="hover:text-primary transition-colors">Jobs</Link></li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold mb-4 text-foreground">Community</h3>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><Link href="/schools" className="hover:text-primary transition-colors">Schools</Link></li>
                <li><Link href="/sports" className="hover:text-primary transition-colors">Sports</Link></li>
                <li><Link href="/groups" className="hover:text-primary transition-colors">Groups</Link></li>
                <li><Link href="/rewards" className="hover:text-primary transition-colors">Rewards</Link></li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold mb-4 text-foreground">Support</h3>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><Link href="/assistant" className="hover:text-primary transition-colors">AI Assistant</Link></li>
                <li><Link href="/plans" className="hover:text-primary transition-colors">Business Plans</Link></li>
                <li><Link href="/add-business" className="hover:text-primary transition-colors">Add Business</Link></li>
              </ul>
            </div>
          </div>
          <div className="mt-12 pt-8 border-t border-border flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">
              © {new Date().getFullYear()} Hempstead.co. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
