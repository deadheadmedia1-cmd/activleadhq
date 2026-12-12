import { describe, expect, it } from "vitest";
import { inquiryEmbedMarkup } from "@/domain/embed";

describe("inquiry embed", () => {
  it("builds a frame for a public form address", () => {
    const markup = inquiryEmbedMarkup("http://127.0.0.1:3000", "/f/frm_abc123def456");
    expect(markup).toBe(
      '<iframe src="http://127.0.0.1:3000/f/frm_abc123def456" title="Inquiry form" width="100%" height="720" style="border:0"></iframe>',
    );
  });

  it("rejects a path that is not a public form", () => {
    expect(inquiryEmbedMarkup("https://activleadhq.com", "/app")).toBeNull();
    expect(inquiryEmbedMarkup("https://activleadhq.com", "/f/not-a-form")).toBeNull();
    expect(inquiryEmbedMarkup("javascript:alert(1)", "/f/frm_abc123def456")).toBeNull();
  });
});
