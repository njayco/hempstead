import { Switch, Route, useLocation, Router as WouterRouter, Redirect } from "wouter";
import { QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { ClerkProvider, SignIn, SignUp, Show, useClerk } from "@clerk/react";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { shadcn } from "@clerk/themes";
import { useEffect, useRef } from "react";

import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";

import NotFound from "@/pages/not-found";
import Home from "@/pages/home";
import Portal from "@/pages/portal";
import Onboarding from "@/pages/onboarding";

import Businesses from "@/pages/businesses";
import BusinessDetail from "@/pages/businesses/detail";
import ClaimBusiness from "@/pages/businesses/claim";
import AddBusiness from "@/pages/businesses/add";

import Events from "@/pages/events";
import EventDetail from "@/pages/events/detail";

import News from "@/pages/news";
import NewsDetail from "@/pages/news/detail";

import Jobs from "@/pages/jobs";
import JobDetail from "@/pages/jobs/detail";

import Schools from "@/pages/schools";
import SchoolDetail from "@/pages/schools/detail";

import Sports from "@/pages/sports";
import Train from "@/pages/train";

import Alerts from "@/pages/alerts";

import Groups from "@/pages/groups";
import GroupDetail from "@/pages/groups/detail";

import Rewards from "@/pages/rewards";

import Plans from "@/pages/plans";

import Assistant from "@/pages/assistant";

import BusinessDashboard from "@/pages/dashboard";

import AdminDashboard from "@/pages/admin";

import { Layout } from "@/components/layout";
import { SplashScreen } from "@/components/SplashScreen";

// Clerk Auth setup
const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);

const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

if (!clerkPubKey) {
  throw new Error("Missing VITE_CLERK_PUBLISHABLE_KEY in .env file");
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/logo.png`,
  },
  variables: {
    colorPrimary: "hsl(215 65% 25%)",
    colorForeground: "hsl(222 47% 11%)",
    colorMutedForeground: "hsl(215 16% 47%)",
    colorDanger: "hsl(0 84.2% 60.2%)",
    colorBackground: "hsl(0 0% 100%)",
    colorInput: "hsl(0 0% 100%)",
    colorInputForeground: "hsl(222 47% 11%)",
    colorNeutral: "hsl(214.3 31.8% 91.4%)",
    fontFamily: "'Plus Jakarta Sans', sans-serif",
    borderRadius: "0.75rem",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox: "bg-white dark:bg-slate-900 rounded-2xl w-[440px] max-w-full overflow-hidden border border-border shadow-lg",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
    headerTitle: "text-2xl font-bold text-foreground",
    headerSubtitle: "text-muted-foreground",
    socialButtonsBlockButtonText: "text-foreground font-medium",
    formFieldLabel: "text-foreground font-medium",
    footerActionLink: "text-primary hover:text-primary/90 font-medium",
    footerActionText: "text-muted-foreground",
    dividerText: "text-muted-foreground",
    identityPreviewEditButton: "text-primary hover:text-primary/90",
    formFieldSuccessText: "text-green-600",
    alertText: "text-destructive font-medium",
    logoBox: "flex justify-center mb-4",
    logoImage: "h-12 w-auto",
    socialButtonsBlockButton: "border-border hover:bg-slate-50",
    formButtonPrimary: "bg-primary hover:bg-primary/90 text-primary-foreground",
    formFieldInput: "bg-white border-input text-foreground",
    footerAction: "bg-slate-50 border-t border-border py-4",
    dividerLine: "bg-border",
    alert: "bg-destructive/10 border border-destructive/20 text-destructive",
    otpCodeFieldInput: "border-input text-foreground",
    formFieldRow: "gap-4",
    main: "gap-6",
  },
};

function SignInPage() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} />
    </div>
  );
}

function SignUpPage() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} />
    </div>
  );
}

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const queryClient = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (
        prevUserIdRef.current !== undefined &&
        prevUserIdRef.current !== userId
      ) {
        queryClient.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, queryClient]);

  return null;
}

function HomeRedirect() {
  return (
    <>
      <Show when="signed-in">
        <Redirect to="/portal" />
      </Show>
      <Show when="signed-out">
        <Layout>
          <Home />
        </Layout>
      </Show>
    </>
  );
}

function AuthRoute({ component: Component }: { component: React.ComponentType }) {
  return (
    <>
      <Show when="signed-in">
        <Layout>
          <Component />
        </Layout>
      </Show>
      <Show when="signed-out">
        <Redirect to="/" />
      </Show>
    </>
  );
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        signIn: {
          start: {
            title: "Welcome to Hempstead",
            subtitle: "Sign in to access your community portal",
          },
        },
        signUp: {
          start: {
            title: "Join Hempstead.co",
            subtitle: "Create your free account today",
          },
        },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <ClerkQueryClientCacheInvalidator />
      <Switch>
        <Route path="/sign-in/*?" component={SignInPage} />
        <Route path="/sign-up/*?" component={SignUpPage} />
        
        <Route path="/" component={HomeRedirect} />
        
        <Route path="/portal">
          <AuthRoute component={Portal} />
        </Route>
        
        <Route path="/onboarding">
          <AuthRoute component={Onboarding} />
        </Route>

        <Route path="/businesses">
          <Layout><Businesses /></Layout>
        </Route>
        <Route path="/businesses/:id">
          <Layout><BusinessDetail /></Layout>
        </Route>
        <Route path="/businesses/:id/claim">
          <AuthRoute component={ClaimBusiness} />
        </Route>
        <Route path="/add-business">
          <AuthRoute component={AddBusiness} />
        </Route>

        <Route path="/events">
          <Layout><Events /></Layout>
        </Route>
        <Route path="/events/:id">
          <Layout><EventDetail /></Layout>
        </Route>

        <Route path="/news">
          <Layout><News /></Layout>
        </Route>
        <Route path="/news/:id">
          <Layout><NewsDetail /></Layout>
        </Route>

        <Route path="/jobs">
          <Layout><Jobs /></Layout>
        </Route>
        <Route path="/jobs/:id">
          <Layout><JobDetail /></Layout>
        </Route>

        <Route path="/schools">
          <Layout><Schools /></Layout>
        </Route>
        <Route path="/schools/:id">
          <Layout><SchoolDetail /></Layout>
        </Route>

        <Route path="/sports">
          <Layout><Sports /></Layout>
        </Route>

        <Route path="/train">
          <Layout><Train /></Layout>
        </Route>

        <Route path="/alerts">
          <Layout><Alerts /></Layout>
        </Route>

        <Route path="/groups">
          <Layout><Groups /></Layout>
        </Route>
        <Route path="/groups/:id">
          <Layout><GroupDetail /></Layout>
        </Route>

        <Route path="/rewards">
          <AuthRoute component={Rewards} />
        </Route>

        <Route path="/plans">
          <Layout><Plans /></Layout>
        </Route>

        <Route path="/assistant">
          <Layout><Assistant /></Layout>
        </Route>

        <Route path="/dashboard">
          <AuthRoute component={BusinessDashboard} />
        </Route>

        <Route path="/admin">
          <AuthRoute component={AdminDashboard} />
        </Route>

        <Route>
          <Layout><NotFound /></Layout>
        </Route>
      </Switch>
    </ClerkProvider>
  );
}

// NOTE: QueryClient is imported/created in main.tsx or exported from lib
import { QueryClient } from "@tanstack/react-query";
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <SplashScreen />
        <WouterRouter base={basePath}>
          <ClerkProviderWithRoutes />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
