import { useEffect } from "react";
import { Ambient } from "./components/ambient";
import { AmbientMobile } from "./components/ambientMobile";
import { Cursor } from "./components/cursor";
import { Hero } from "./sections/hero";
import { About } from "./sections/about";
import { IconVortex } from "./sections/iconVortex";
import { TechStack } from "./sections/techStack";
import { CodeTime } from "./sections/codeTime";
import { Projects } from "./sections/projects";
import { Contact } from "./sections/contact";
import { SiteFooter } from "./components/siteFooter";
import { Scrollbar } from "./components/scrollbar";
import { useSmoothScroll } from "./lib/useSmoothScroll";
import { useGlassLight } from "./lib/useGlassLight";
import { startEntrance } from "./lib/intro";
import { scrollMemory } from "./lib/scrollMemory";
import { MOBILE } from "./lib/device";

export default function App() {
  useSmoothScroll();
  useGlassLight();

  // entering the page: intro or returning to the remembered place (lib/intro.ts, lib/scrollMemory.ts)
  useEffect(() => startEntrance(scrollMemory), []);

  return (
    <>
      {/* phone: background drawn once, movement done by CSS (see ambientMobile.tsx) */}
      {MOBILE ? <AmbientMobile /> : <Ambient />}
      <main>
        <Cursor />
        <Hero />
        <About />
        {/* phone: instead of a 3D swirl, light, sliding stripes of icons */}
        {MOBILE ? <TechStack /> : <IconVortex />}
        <CodeTime />
        <Projects />
        <Contact />
      </main>
      <SiteFooter />
      <Scrollbar />
    </>
  );
}
