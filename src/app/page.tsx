import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { HeroSection } from '@/components/landing/HeroSection';
import { ServicesSection } from '@/components/landing/ServicesSection';
import { TrustSection } from '@/components/landing/TrustSection';

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col pb-20 sm:pb-16">
      <Header />
      <main className="flex-1">
        <HeroSection />
        <ServicesSection />
        <TrustSection />
      </main>
      <Footer />
    </div>
  );
}
