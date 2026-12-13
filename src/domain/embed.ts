const ORIGIN = /^https?:\/\/[A-Za-z0-9.-]+(?::\d+)?$/;
const FORM_PATH = /^\/f\/frm_[a-f0-9]{8,32}$/;

export function formCaptureUrl(origin: string, path: string): string | null {
  if (!ORIGIN.test(origin) || !FORM_PATH.test(path)) return null;
  return `${origin}${path}`;
}

export function inquiryEmbedMarkup(origin: string, path: string): string | null {
  const src = formCaptureUrl(origin, path);
  if (!src) return null;
  return `<iframe src="${src}" title="Inquiry form" width="100%" height="720" style="border:0"></iframe>`;
}
