import { BUSINESS_DETAILS, PH_LAWS } from "@/lib/legal";

export const metadata = {
  title: "Terms of Service",
  description: "Platform terms, landowner responsibilities, and Philippine legal notices for PlotPH.",
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6">
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-widest text-[#855B10]">Legal &amp; Compliance</p>
        <h1 className="font-display text-3xl font-bold text-[#184638]">Terms of Service</h1>
        <p className="text-sm text-[#4A5D56]">Last updated: {BUSINESS_DETAILS.lastUpdated}</p>
      </div>

      <section className="space-y-3 rounded-2xl border border-[#DCD6C8] bg-white p-6 text-sm leading-relaxed text-[#16221E]">
        <h2 className="font-display text-xl font-bold text-[#184638]">1. Platform Role (RA 9646 Notice)</h2>
        <p>
          PlotPH is an online mapping and direct inquiry platform. PlotPH does not act as a licensed real estate broker, appraiser, or escrow agent under Republic Act No. 9646 (RESA). All legal due diligence, Transfer Certificate of Title (TCT) verification, geodetic surveys, and notarized deeds must be completed directly between parties with licensed professionals.
        </p>

        <h2 className="pt-2 font-display text-xl font-bold text-[#184638]">2. Honest Listings, Moderation &amp; Map Location</h2>
        <p>
          Landowners must submit accurate boundary drawings and genuine photos of the property. All listings undergo administrator review before public display. Misleading claims, fabricated reviews, or unauthorized boundaries are rejected. Browser location requests on the map are used solely to center your current map view and are never stored by PlotPH (default fallback: Bacolod City).
        </p>

        <h2 className="pt-2 font-display text-xl font-bold text-[#184638]">3. Philippine Legal References</h2>
        <ul className="list-disc space-y-1.5 pl-5">
          {PH_LAWS.map((law) => (
            <li key={law.code}>
              <a href={law.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#184638] underline">
                {law.code}: {law.title}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
