import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Reveal } from "../components/reveal";
import { LanguageSwitch } from "../components/languageSwitch";
import { Fade } from "../components/fade";
import { useSectionHold } from "../lib/useSectionHold";
import { ScrollHint } from "../components/scrollHint";
import { useIntroGate } from "../lib/intro";
import { MOBILE } from "../lib/device";

export function Hero() {
  const { t } = useTranslation();
  const root = useRef<HTMLElement>(null);
  // hero: a light, very soft hold, because it starts from the first scroll
  useSectionHold(root, 0.18, 2.8);

  // the text is mounted from the start (the word split happens in the dark),
  // and the word animation waits for the "text" gate (see useWordReveal)
  const chromeReady = useIntroGate("chrome");

  return (
    <section
      ref={root}
      data-hold
      // exactly one screen tall: the spacer below absorbs any lack of room
      className={`relative flex flex-col px-6 py-8 md:px-[max(4rem,calc((100vw-120rem)/2))] ${
        MOBILE ? "h-svh justify-start" : "h-screen justify-start"
      }`}
    >
      <header
        className={`relative z-10 flex shrink-0 items-center justify-between transition-opacity duration-[1400ms] ease-out ${
          chromeReady ? "opacity-100" : "opacity-0"
        }`}
      >
        <span className="text-lg font-semibold tracking-tight">Piotr</span>
        <LanguageSwitch />
      </header>

      {/* Phone: the text starts at a fixed place from the top (so Polish and English start
          at the same height). That space is a flexible spacer instead of a fixed margin:
          when a language needs more lines it shrinks, so the text never runs past the
          bottom of the screen and nothing has to be made smaller. */}
      {MOBILE && (
        <div aria-hidden="true" className="min-h-0 shrink basis-[22svh]" />
      )}

      <Fade
        mode="out"
        className={`relative z-10 max-w-5xl shrink-0 ${MOBILE ? "" : "mt-auto"}`}
      >
        <Reveal
          as="p"
          text={t("hero.eyebrow")}
          className="mb-6 text-sm uppercase tracking-[0.3em] text-white/50"
        />
        <Reveal
          as="h1"
          text={t("hero.title")}
          className="text-5xl font-semibold leading-[1.05] tracking-tight md:text-8xl"
        />
        <Reveal
          as="p"
          text={t("hero.subtitle")}
          className="mt-8 max-w-xl text-lg text-white/60"
        />
      </Fade>

      {/* Computer: space under the text (it used to be pb-24 on the block). It is
          shrinkable, so a longer language takes this space instead of overflowing. */}
      {!MOBILE && (
        <div aria-hidden="true" className="min-h-0 shrink basis-24" />
      )}
      <ScrollHint />
    </section>
  );
}
