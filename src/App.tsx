import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SessionProvider } from "@/providers/SessionProvider";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import ClearSession from "./pages/ClearSession";
import AuthDebug from "./pages/AuthDebug";
import CreateUser from "./pages/CreateUser";
import Capture from "./pages/Capture";
import Dashboard from "./pages/Dashboard";
import Monthly from "./pages/Monthly";
import Industries from "./pages/Industries";
import Profile from "./pages/Profile";
import Users from "./pages/Users";
import LeadDetail from "./pages/LeadDetail";
import ArchivedLeads from "./pages/ArchivedLeads";
import Debug from "./pages/Debug";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <SessionProvider>
        <BrowserRouter
          future={{
            v7_startTransition: true,
            v7_relativeSplatPath: true,
          }}
        >
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/clear-session" element={<ClearSession />} />
            <Route path="/auth-debug" element={<AuthDebug />} />
            <Route path="/create-user" element={<CreateUser />} />

            <Route path="/capture" element={<Capture />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/monthly" element={<Monthly />} />
            <Route path="/industries" element={<Industries />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/users" element={<Users />} />
            <Route path="/leads/:id" element={<LeadDetail />} />
            <Route path="/archived-leads" element={<ArchivedLeads />} />
            <Route path="/debug" element={<Debug />} />

            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </SessionProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;