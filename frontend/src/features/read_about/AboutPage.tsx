import { useEffect, useRef } from "react";
import { Link } from "react-router";
import meme from "@/features/read_about/meme.webp";

/** What the site is and why it exists, in the owner's own words. */
export function AboutPage() {
  const headingRef = useRef<HTMLHeadingElement>(null);

  // So that screen readers notice the new page.
  useEffect(() => headingRef.current?.focus({ preventScroll: true }), []);

  return (
    <main className="about">
      <h1 ref={headingRef} tabIndex={-1}>
        About this site
      </h1>
      <Link to="/">Back to the start</Link>
      <p>
        This website has no affiliation with LangChain whatsoever, and is simply
        a free passion project.
      </p>
      <img
        src={meme}
        width={614}
        height={459}
        alt="A meme with the robot Bender from Futurama, who says: “I'll make my own LangChain certification quiz with blackjack and hookers”"
      />
      <p>
        I'm a developer who's studying for the LangChain certification exam.
        After completing LangChain's{" "}
        <a
          href="https://academy.langchain.com/courses/lcae-practice-exam"
          target="_blank"
        >
          official practice exam
        </a>
        , I was sad that it was only 20 questions long, while the real exam has
        40 questions.
      </p>
      <p>
        I wished it was the other way around: hundreds of questions on the
        practice exam, and only 40 on the real one. I wanted the practice exam
        to be 10x harder than the actual exam, so that I could go into the
        actual exam feeling confident I'll pass.
      </p>
      <p>
        So I built this site as a tool for myself and others. All of its
        questions are based on the content of LangChain Academy. Full
        disclosure: I have no idea if this is actually "harder" than the real
        exam, since I haven't taken it yet.
      </p>
      <p>
        If a question is unclear, incorrect or outdated, please{" "}
        <a
          href="https://github.com/derickdowney/langchain-unofficial-certification-practice-quiz/issues"
          target="_blank"
        >
          open an issue on GitHub
        </a>
        . Thank you!
      </p>
    </main>
  );
}
