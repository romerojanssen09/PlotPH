import { siteUrl } from "./metadata";

export function JsonLd() {
  const orgId = `${siteUrl}/#org`;
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": orgId,
        name: "PlotPH",
        url: siteUrl,
        logo: `${siteUrl}/icon.png`,
        areaServed: { "@type": "Country", name: "Philippines" },
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        url: siteUrl,
        name: "PlotPH",
        inLanguage: "en-PH",
        publisher: { "@id": orgId },
        potentialAction: {
          "@type": "SearchAction",
          target: `${siteUrl}/explore?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
