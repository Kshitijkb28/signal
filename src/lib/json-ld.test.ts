import { describe, expect, it } from "vitest";
import { jsonLd, postalAddress } from "./json-ld";

describe("jsonLd", () => {
  it("cannot close its <script> whatever the content says (editable names reach it)", () => {
    const data = { "@type": "Organization", name: "</script><script src=//x.yz>", note: "a < b & c > d" };
    const out = jsonLd(data);
    expect(out).not.toContain("<");
    expect(JSON.parse(out)).toEqual(data);
  });
});

describe("postalAddress", () => {
  it("takes the country from the location line", () => {
    expect(postalAddress("Gurugram", "Gurugram, India")).toEqual({ "@type": "PostalAddress", addressLocality: "Gurugram", addressCountry: "India" });
    expect(postalAddress("Dubai", "Business Bay, Dubai, United Arab Emirates").addressCountry).toBe("United Arab Emirates");
    expect(postalAddress("Mohali", "Mohali")).toEqual({ "@type": "PostalAddress", addressLocality: "Mohali" });
    expect(postalAddress("Pune", "Pune, ")).toEqual({ "@type": "PostalAddress", addressLocality: "Pune" });
  });
});
