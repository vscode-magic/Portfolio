import skycastImage from "../assets/projects/skycast.png";
import portfolioImage from "../assets/projects/portfolio.png";

export type Project = {
  id: string; // translation key: projects.items.<id>.summary
  name: string;
  image: string; // imported file from src/assets/projects/
  stack: string[];
};

// Another project: import the screenshot at the top, add the object and the key projects.items.<id>.summary
// in pl.json and en.json. Four designs make a complete bento set, each additional four
// they repeat it lower down.
export const PROJECTS: Project[] = [
  {
    id: "skycast",
    name: "SkyCast",
    image: skycastImage,
    stack: ["JavaScript", "Firebase", "GSAP", "Open-Meteo"],
  },
  {
    id: "portfolio",
    name: "Portfolio",
    image: portfolioImage,
    stack: ["React", "TypeScript", "GSAP", "FastAPI", "Turso"],
  },
];
