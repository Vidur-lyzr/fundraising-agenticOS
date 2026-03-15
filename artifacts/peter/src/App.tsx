import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";

import { Layout } from "@/components/layout";
import Dashboard from "@/pages/dashboard";
import Investors from "@/pages/investors";
import WorkflowsPage from "@/pages/workflows";
import AnalystConsole from "@/pages/analyst";
import PeterConsole from "@/pages/peter";
import Campaigns from "@/pages/campaigns";
import Architecture from "@/pages/architecture";
import IntegrationsPage from "@/pages/integrations";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    }
  }
});

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/investors" component={Investors} />
        <Route path="/workflows" component={WorkflowsPage} />
        <Route path="/analyst" component={AnalystConsole} />
        <Route path="/peter" component={PeterConsole} />
        <Route path="/campaigns" component={Campaigns} />
        <Route path="/integrations" component={IntegrationsPage} />
        <Route path="/architecture" component={Architecture} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
