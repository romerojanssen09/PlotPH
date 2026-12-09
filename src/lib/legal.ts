export const BUSINESS_DETAILS = {
  platformName: "PlotPH",
  legalEntity: "PlotPH Land Marketplace (Philippines)",
  address: "Metro Manila, National Capital Region, Philippines",
  supportEmail: "support@plotph.ph",
  privacyEmail: "privacy@plotph.ph",
  developerEmail: "romerojanssen09@gmail.com",
  dpoTitle: "Data Protection Officer",
  registrationNote: "Configurable pre-launch business details — update in src/lib/legal.ts with SEC/DTI registration before public commercial launch.",
  lastUpdated: "December 9, 2026",
} as const;

export const PH_LAWS = [
  {
    code: "RA 10173",
    title: "Data Privacy Act of 2012",
    authority: "National Privacy Commission (NPC)",
    url: "https://privacy.gov.ph/data-privacy-act/",
    summary: "Governs the collection, processing, storage, consent, and deletion rights of personal data in the Philippines.",
  },
  {
    code: "RA 8792",
    title: "Electronic Commerce Act of 2000",
    authority: "Department of Trade and Industry (DTI)",
    url: "https://www.officialgazette.gov.ph/2000/06/14/republic-act-no-8792-s-2000/",
    summary: "Recognizes electronic documents, inquiries, and digital communications in commercial transactions.",
  },
  {
    code: "RA 7394",
    title: "Consumer Act of the Philippines",
    authority: "Department of Trade and Industry (DTI)",
    url: "https://www.officialgazette.gov.ph/1992/04/13/republic-act-no-7394-s-1992/",
    summary: "Protects consumers against deceptive, unfair, and unconscionable sales practices and false claims.",
  },
  {
    code: "RA 9646",
    title: "Real Estate Service Act of the Philippines (RESA)",
    authority: "Professional Regulation Commission (PRC)",
    url: "https://www.officialgazette.gov.ph/2009/06/29/republic-act-no-9646/",
    summary: "PlotPH is a direct land-listing and inquiry platform, not a licensed real estate brokerage. Formal title verification, deeds, and transfers must be handled with licensed professionals and the Registry of Deeds.",
  },
] as const;
