import React, { useEffect, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Layout } from './components/Layout';
import { Preloader } from './components/Preloader';
import { Hero } from './components/Hero';
import { CinematicFilm } from './features/CinematicFilm';
import { FoodReveal } from './features/FoodReveal';
import { AtmosphereSection } from './features/AtmosphereSection';
import { VisitSection } from './features/VisitSection';
import { ReservationsDemo } from './features/ReservationsDemo';
import { AdminLogin } from './features/admin/AdminLogin';
import { AdminDashboard } from './features/admin/AdminDashboard';
import './styles/global.css';

gsap.registerPlugin(ScrollTrigger);

function App() {
  const [isLoaded, setIsLoaded] = useState(false);
  const pathname =
    typeof window !== 'undefined' ? window.location.pathname.replace(/\/+$/, '') || '/' : '/';
  const isReservationsDemo = pathname === '/reservations';
  const isAdminLogin = pathname === '/admin/login';
  const isAdminDashboard = pathname === '/admin';

  useEffect(() => {
    if (import.meta.env.DEV) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      console.info(`[motion] prefers-reduced-motion: ${reduced ? 'reduce' : 'no-preference'}`);
    }
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    // Refresh after preloader unmount + layout paint so ScrollTrigger measurements are correct.
    const raf = requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });
    const t = setTimeout(() => ScrollTrigger.refresh(), 250);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
    };
  }, [isLoaded]);

  if (isReservationsDemo) {
    return <ReservationsDemo />;
  }

  if (isAdminLogin) {
    return <AdminLogin />;
  }

  if (isAdminDashboard) {
    return <AdminDashboard />;
  }

  return (
    <>
      {!isLoaded && <Preloader onComplete={() => setIsLoaded(true)} />}
      {isLoaded && (
        <Layout>
          <Hero />
          <CinematicFilm />
          <FoodReveal />
          <AtmosphereSection />
          <VisitSection />
        </Layout>
      )}
    </>
  );
}

export default App;
