/** "Asha Rao - Data Engineer - Tailspin.pdf", safe on every computer. */
export function resumeFileName(
  ...parts: (string | null | undefined)[]
): string {
  const clean = parts
    .map((part) =>
      (part ?? "")
        // eslint-disable-next-line no-control-regex
        .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ")
        .replace(/\s+/g, " ")
        .slice(0, 60)
        .replace(/^[\s.]+|[\s.]+$/g, ""),
    )
    .filter(Boolean);
  return `${clean.length > 0 ? clean.join(" - ") : "Resume"}.pdf`;
}

/** Makes the PDF of this LaTeX and saves it. Throws with words to show. */
export async function downloadResumePdf(
  latexSource: string,
  fileName: string,
): Promise<void> {
  const response = await fetch("/api/resume-pdf", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ latexSource }),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as {
      message?: string;
    };
    throw new Error(
      body.message ?? "The PDF couldn't be made. Please try again.",
    );
  }

  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 10_000);
}
