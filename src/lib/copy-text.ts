/** Copies a text within the tap on `button`, and says whether it worked. */
export async function copyText(text: string, button: Element) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // The clipboard needs https or localhost; a phone in the same Wi-Fi has neither.
    const focused = document.activeElement;
    const area = document.createElement("textarea");
    area.value = text;
    area.readOnly = true; // no keyboard on a phone
    area.className = "fixed top-0 opacity-0";
    // Next to the button: a dialog takes the focus back from everything outside of it, and with it the selection.
    (button.parentElement ?? document.body).append(area);
    area.select();
    const done = document.execCommand("copy");
    area.remove();
    if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
    return done;
  }
}
