import { type MouseEventHandler, useEffect, useRef } from "react";
import { DISCLAIMER, SHORT_DISCLAIMER, SITE_NAME } from "@/shared/disclaimer";

const STORAGE_KEY = "disclaimer-accepted";

// localStorage throws in some browsers when storage is blocked. The dialog then
// shows after every reload, and the site still works.
function wasAccepted(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

function saveAccepted(): void {
  try {
    localStorage.setItem(STORAGE_KEY, "yes");
  } catch {
    // Nothing to do: see above.
  }
}

interface DisclaimerProps {
  /** The page that is open. Each navigation brings a new object. */
  location: { pathname: string };
  /** For a click on a link to a page of this site. */
  openPage: MouseEventHandler<HTMLAnchorElement>;
}

/** The banner on every page, and the dialog that covers the start page until the visitor accepts it. */
export function Disclaimer({ location, openPage }: DisclaimerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const acceptButton = useRef<HTMLButtonElement>(null);
  const accepted = useRef(false); // For when storage is blocked.

  function open() {
    dialog.current?.showModal();
    acceptButton.current?.focus(); // The browser takes the first control, which is the link.
  }

  function accept() {
    accepted.current = true;
    saveAccepted();
    dialog.current?.close();
    // Otherwise it keeps the focus for some milliseconds, and a quick second Enter gets lost.
    acceptButton.current?.blur();
  }

  // Only the start page needs it, because every quiz starts there. A dialog that is still open belongs to the
  // page before.
  useEffect(() => {
    dialog.current?.close();
    if (location.pathname === "/" && !accepted.current && !wasAccepted()) {
      open();
    }
  }, [location]);

  return (
    <>
      <aside className="disclaimer-banner" aria-label="Disclaimer">
        <strong>{SHORT_DISCLAIMER}</strong>
        <button type="button" onClick={open}>
          Details
        </button>
      </aside>

      {/* Escape must not skip it: closedby does that, and onCancel covers browsers without it. */}
      <dialog
        ref={dialog}
        className="disclaimer-dialog"
        closedby="none"
        aria-labelledby="disclaimer-title"
        onCancel={(event) => event.preventDefault()}
      >
        <h2 id="disclaimer-title">{SITE_NAME}</h2>
        <p>{DISCLAIMER}</p>
        <p>
          <a href="/about" onClick={openPage}>
            Learn more
          </a>
        </p>
        <button ref={acceptButton} type="button" onClick={accept}>
          I understand
        </button>
      </dialog>
    </>
  );
}
