import { useEffect } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { ErrorBoundary } from "./components/ErrorBoundary.jsx";
import { Footer } from "./components/Footer.jsx";
import { Header } from "./components/Header.jsx";
import { RequireAuth } from "./components/RequireAuth.jsx";
import { RequireRole } from "./components/RequireRole.jsx";
import { ServerStatusBanner } from "./components/ServerStatusBanner.jsx";
import { About } from "./pages/About";
import { Admin } from "./pages/Admin";
import { CreateListing } from "./pages/CreateListing";
import { Home } from "./pages/Home";
import { Listing } from "./pages/Listing";
import { NotFound } from "./pages/NotFound";
import { Profile } from "./pages/Profile";
import { SignIn } from "./pages/SignIn";
import { SignUp } from "./pages/SignUp";

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [pathname]);

  return null;
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <div className="flex min-h-screen flex-col">
          <ServerStatusBanner />
          <Header />
          <main className="flex-1">
            <ScrollToTop />
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/about" element={<About />} />
              <Route path="/sign-in" element={<SignIn />} />
              <Route path="/sign-up" element={<SignUp />} />
              <Route path="/listing/:id" element={<Listing />} />

              <Route element={<RequireAuth />}>
                <Route path="/profile" element={<Profile />} />
                <Route element={<RequireRole roles={["agent", "owner"]} />}>
                  <Route path="/create-listing" element={<CreateListing />} />
                </Route>
                <Route
                  element={<RequireRole roles={["agent", "owner", "admin"]} />}
                >
                  <Route path="/update-listing/:id" element={<CreateListing />} />
                </Route>
                <Route element={<RequireRole roles={["admin"]} />}>
                  <Route path="/admin" element={<Admin />} />
                </Route>
              </Route>

              <Route path="*" element={<NotFound />} />
            </Routes>
          </main>
          <Footer />
        </div>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
