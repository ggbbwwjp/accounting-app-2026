import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import DashboardLayout from "./components/DashboardLayout";
import Dashboard from "./pages/Dashboard";
import ReceiptUpload from "./pages/ReceiptUpload";
import ReceiptConfirm from "./pages/ReceiptConfirm";
import JournalEntry from "./pages/JournalEntry";
import JournalList from "./pages/JournalList";
import AccountCategories from "./pages/AccountCategories";
import FinancialStatements from "./pages/FinancialStatements";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/receipts/upload" component={ReceiptUpload} />
      <Route path="/receipts/confirm" component={ReceiptConfirm} />
      <Route path="/journal/entry" component={JournalEntry} />
      <Route path="/journal/list" component={JournalList} />
      <Route path="/accounts" component={AccountCategories} />
      <Route path="/financial-statements" component={FinancialStatements} />
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <DashboardLayout>
            <Router />
          </DashboardLayout>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
