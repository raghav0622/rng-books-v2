/** Phones share the file itself; elsewhere WhatsApp opens with a short note. */
export async function shareFile(file: File, text: string): Promise<"shared" | "opened"> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name });
    } catch (error) {
      // Closing the share sheet is not an error.
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        throw error;
      }
    }
    return "shared";
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  return "opened";
}
