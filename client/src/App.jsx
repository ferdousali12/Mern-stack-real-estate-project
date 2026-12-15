import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { ErrorBoundary } from "./components/ErrorBoundary.jsx";
import { Footer } from "./components/Footer.jsx";
import { Header } from "./components/Header.jsx";
import { BottomNav } from "./components/BottomNav.jsx";
import { RequireAuth } from "./components/RequireAuth.jsx";
import { RequireRole } from "./components/RequireRole.jsx";
import { ServerStatusBanner } from "./components/ServerStatusBanner.jsx";
import { WelcomeToast } from "./components/WelcomeToast.jsx";

const About = lazy(() =>
  import("./pages/About").then((module) => ({ default: module.About })),
);
const Admin = lazy(() =>
  import("./pages/Admin").then((module) => ({ default: module.Admin })),
);
const Company = lazy(() =>
  import("./pages/Company").then((module) => ({ default: module.Company })),
);
const CompanyJoin = lazy(() =>
  import("./pages/CompanyJoin").then((module) => ({
    default: module.CompanyJoin,
  })),
);
const CreateListing = lazy(() =>
  import("./pages/CreateListing").then((module) => ({
    default: module.CreateListing,
  })),
);
const Dashboard = lazy(() =>
  import("./pages/Dashboard").then((module) => ({
    default: module.Dashboard,
  })),
);
const ForgotPassword = lazy(() =>
  import("./pages/ForgotPassword").then((module) => ({
    default: module.ForgotPassword,
  })),
);
const ResetPassword = lazy(() =>
  import("./pages/ResetPassword").then((module) => ({
    default: module.ResetPassword,
  })),
);
const Home = lazy(() =>
  import("./pages/Home").then((module) => ({ default: module.Home })),
);
const Inbox = lazy(() =>
  import("./pages/Inbox").then((module) => ({ default: module.Inbox })),
);
const Listing = lazy(() =>
  import("./pages/Listing").then((module) => ({ default: module.Listing })),
);
const NotFound = lazy(() =>
  import("./pages/NotFound").then((module) => ({ default: module.NotFound })),
);
const Profile = lazy(() =>
  import("./pages/Profile").then((module) => ({ default: module.Profile })),
);
const PublicCompany = lazy(() =>
  import("./pages/PublicCompany.jsx").then((module) => ({
    default: module.PublicCompany,
  })),
);
const ProviderProfile = lazy(() =>
  import("./pages/ProviderProfile").then((module) => ({ default: module.ProviderProfile })),
);
const ServiceRequests = lazy(() =>
  import("./pages/ServiceRequests").then((module) => ({ default: module.ServiceRequests })),
);
const Tenancies = lazy(() =>
  import("./pages/Tenancies").then((module) => ({ default: module.Tenancies })),
);
const TenancyDetail = lazy(() =>
  import("./pages/Tenancies").then((module) => ({ default: module.TenancyDetail })),
);
const ProviderJobs = lazy(() =>
  import("./pages/ProviderJobs").then((module) => ({ default: module.ProviderJobs })),
);
const ProviderDirectory = lazy(() =>
  import("./pages/Providers").then((module) => ({ default: module.ProviderDirectory })),
);
const PublicProvider = lazy(() =>
  import("./pages/Providers").then((module) => ({ default: module.PublicProvider })),
);
const Saved = lazy(() =>
  import("./pages/Saved").then((module) => ({ default: module.Saved })),
);
const SignIn = lazy(() =>
  import("./pages/SignIn").then((module) => ({ default: module.SignIn })),
);
const SignUp = lazy(() =>
  import("./pages/SignUp").then((module) => ({ default: module.SignUp })),
);

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [pathname]);

  return null;
}

function RouteFallback() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <div className="skeleton h-8 w-1/3" />
      <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="skeleton h-64 rounded-2xl" />
        ))}
      </div>
      <span className="sr-only" role="status">
        Loading page…
      </span>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <div className="flex min-h-screen flex-col pb-[var(--mobile-nav-height)] has-[.listing-contact-bar]:pb-[calc(var(--mobile-nav-height)+5rem)] md:pb-0 md:has-[.listing-contact-bar]:pb-20 lg:has-[.listing-contact-bar]:pb-0">
          <ServerStatusBanner />
          <Header />
          <WelcomeToast />
          <main className="flex-1">
            <ScrollToTop />
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/about" element={<About />} />
                <Route path="/sign-in" element={<SignIn />} />
                <Route path="/sign-up" element={<SignUp />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/listing/:id" element={<Listing />} />
                <Route path="/company/:slug" element={<PublicCompany />} />
                <Route path="/providers" element={<ProviderDirectory />} />
                <Route path="/providers/:id" element={<PublicProvider />} />

                <Route element={<RequireAuth />}>
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/company" element={<Company />} />
                  <Route path="/company/join" element={<CompanyJoin />} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/saved" element={<Saved />} />
                  <Route path="/service-requests" element={<ServiceRequests />} />
                  <Route path="/tenancies" element={<Tenancies />} />
                  <Route path="/tenancies/:id" element={<TenancyDetail />} />
                  <Route element={<RequireRole roles={["provider"]} />}>
                    <Route path="/provider/profile" element={<ProviderProfile />} />
                    <Route path="/provider/jobs" element={<ProviderJobs />} />
                  </Route>
                  <Route
                    element={<RequireRole roles={["agent", "owner", "company"]} />}
                  >
                    <Route path="/create-listing" element={<CreateListing />} />
                  </Route>
                  <Route
                    element={
                      <RequireRole roles={["agent", "owner", "company", "admin"]} />
                    }
                  >
                    <Route
                      path="/update-listing/:id"
                      element={<CreateListing />}
                    />
                    <Route path="/inbox" element={<Inbox />} />
                  </Route>
                  <Route element={<RequireRole roles={["admin"]} />}>
                    <Route path="/admin" element={<Admin />} />
                  </Route>
                </Route>

                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </main>
          <Footer />
          <BottomNav />
        </div>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
