import Link from "next/link";
import { BUSINESS_DETAILS, PH_LAWS } from "@/lib/legal";

export const metadata = {
  title: "Privacy Policy",
  description: "How PlotPH collects, protects, and lets you delete your personal data under Philippine law.",
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6">
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-widest text-[#855B10]">Legal &amp; Compliance</p>
        <h1 className="font-display text-3xl font-bold text-[#184638]">Privacy Policy</h1>
        <p className="text-sm text-[#4A5D56]">Last updated: {BUSINESS_DETAILS.lastUpdated}</p>
      </div>

      <section className="space-y-3 rounded-2xl border border-[#DCD6C8] bg-white p-6 text-sm leading-relaxed text-[#16221E]">
        <h2 className="font-display text-xl font-bold text-[#184638]">1. Business &amp; Data Controller</h2>
        <p>
          <strong>{BUSINESS_DETAILS.legalEntity}</strong> ({BUSINESS_DETAILS.address}) operates PlotPH. For privacy questions or requests, contact our {BUSINESS_DETAILS.dpoTitle} at{" "}
          <a href={`mailto:${BUSINESS_DETAILS.privacyEmail}`} className="font-semibold text-[#184638] underline">
            {BUSINESS_DETAILS.privacyEmail}
          </a>.
        </p>

        <h2 className="pt-2 font-display text-xl font-bold text-[#184638]">2. Data Minimization &amp; Location Privacy</h2>
        <p>
          We collect only the minimum information required to operate land listings and buyer-landowner negotiations: your display name, email address, drawn land boundaries, listing photos, and inquiry messages. Uploaded photos automatically have hidden camera details and GPS location tags removed before saving.
        </p>
        <p>
          <strong>Device Location (No Location Saved):</strong> When you allow browser location access on the map, your current coordinates are used <strong>only temporarily in your browser to center the map view</strong>. Your personal device location is never transmitted to or saved on PlotPH servers. If you decline location access, the map defaults to Bacolod City.
        </p>

        <h2 className="pt-2 font-display text-xl font-bold text-[#184638]">3. Your Rights &amp; Data Deletion</h2>
        <p>
          Under the Data Privacy Act of 2012 (RA 10173), you have the right to access, export, correct, and permanently delete your personal data. Signed-in members can export or delete their data anytime on the{" "}
          <Link href="/account/privacy" className="font-semibold text-[#184638] underline">
            Account &amp; Privacy
          </Link>{" "}
          page.
        </p>

        <h2 className="pt-2 font-display text-xl font-bold text-[#184638]">4. Applicable Philippine Laws</h2>
        <ul className="space-y-3 pt-1">
          {PH_LAWS.map((law) => (
            <li key={law.code} className="rounded-xl bg-[#F1EDE4] p-3.5">
              <a
                href={law.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-[#184638] underline"
              >
                {law.code} — {law.title} ({law.authority})
              </a>
              <p className="mt-1 text-xs text-[#4A5D56]">{law.summary}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
