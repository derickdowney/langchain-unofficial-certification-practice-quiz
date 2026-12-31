import { type ReactNode, useEffect, useRef } from "react";
import { Link, useLocation } from "react-router";
import meme from "@/features/read_about/meme.webp";

interface AboutPageProps {
  /** The button that deletes the account. Empty if nobody is signed in. */
  deleteAccount?: ReactNode;
}

/**
 * What the site is and why it exists, in the owner's own words. And what it keeps of somebody who signs in: WorkOS's
 * page has a link to that part, `/about#sign-in`.
 */
export function AboutPage({ deleteAccount }: AboutPageProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { hash } = useLocation();

  useEffect(() => {
    // Most browsers look for this part before React has drawn the page, and then stay at the top.
    const part = document.getElementById(hash.slice(1));
    // So that screen readers notice the new page.
    (part ?? headingRef.current)?.focus({ preventScroll: true });
    part?.scrollIntoView();
  }, [hash]);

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
        If a question is unclear, incorrect, or outdated, please{" "}
        <a
          href="https://github.com/derickdowney/langchain-unofficial-certification-practice-quiz/issues"
          target="_blank"
        >
          open an issue on GitHub
        </a>
        . Thank you!
      </p>
      <h2 id="sign-in" tabIndex={-1}>
        If you sign in
      </h2>
      <p>
        Signing in is optional. It keeps your quizzes and your answers on this
        site's server, so that you have them on all of your devices. I only use
        them to show them to you, and to see whether the site works. WorkOS, the
        company that runs the sign-in for me, keeps your email address, and also
        your name and picture if you sign in with GitHub. You can delete all of
        it here at any time. A week later, it's gone from my backups too.
      </p>
      {deleteAccount}
    </main>
  );
}
