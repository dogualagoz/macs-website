import React from "react";
import HeroSection from '../components/HeroSection';
import AboutSection from '../components/AboutSection';
import Dashboard from "../components/DashBoard";
import '../../../styles/pages/home.css';
import SEO from "../../../shared/components/seo/SEO";
import { AsciiDivider } from "../../../shared/components/winter";

export default function Home() {
  return (
    <>
      <SEO 
        title="MACS - Matematik ve Bilgisayar Bilimleri Topluluğu"
        description="MACS, Eskişehir Osmangazi Üniversitesi Matematik ve Bilgisayar Bilimleri Bölümü öğrencilerinin kurduğu, yazılım projeleri ve etkinlikler düzenleyen aktif bir öğrenci topluluğudur."
        keywords="MACS, Matematik, Bilgisayar Bilimleri, ESOGÜ, yazılım, topluluk, öğrenci kulübü"
        url="https://macsclub.com.tr"
      />
      <div className="page-content fade-in">
          <HeroSection />
          <Dashboard></Dashboard>
          {/* <EventsSection />
          <ProjectsSection /> */}
          <AsciiDivider tone="light" />
          <AboutSection />
      </div>
    </>
  );
}