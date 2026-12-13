import QRCode from "qrcode";
import { describe, expect, it } from "vitest";
import { formCaptureUrl, inquiryEmbedMarkup } from "@/domain/embed";

describe("inquiry embed", () => {
  it("builds a frame for a public form address", () => {
    const markup = inquiryEmbedMarkup("http://127.0.0.1:3000", "/f/frm_abc123def456");
    expect(markup).toBe(
      '<iframe src="http://127.0.0.1:3000/f/frm_abc123def456" title="Inquiry form" width="100%" height="720" style="border:0"></iframe>',
    );
  });

  it("builds the same address a code can encode", () => {
    expect(formCaptureUrl("https://activleadhq.com", "/f/frm_abc123def456")).toBe(
      "https://activleadhq.com/f/frm_abc123def456",
    );
    expect(formCaptureUrl("https://activleadhq.com", "/app")).toBeNull();
  });

  it("encodes that address as a PNG code", async () => {
    const url = formCaptureUrl("https://activleadhq.com", "/f/frm_abc123def456");
    const image = await QRCode.toDataURL(url ?? "", { errorCorrectionLevel: "M", margin: 2, width: 240 });
    expect(image.startsWith("data:image/png;base64,")).toBe(true);
  });

  it("rejects a path that is not a public form", () => {
    expect(inquiryEmbedMarkup("https://activleadhq.com", "/app")).toBeNull();
    expect(inquiryEmbedMarkup("https://activleadhq.com", "/f/not-a-form")).toBeNull();
    expect(inquiryEmbedMarkup("javascript:alert(1)", "/f/frm_abc123def456")).toBeNull();
  });
});
