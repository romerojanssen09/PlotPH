import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-6 py-16 text-center">
      <img src="/plotph-mark.svg" alt="PlotPH mark" className="mb-6 h-16 w-16 rounded-2xl shadow-sm" />
      <p className="text-sm font-bold uppercase tracking-widest text-[#855B10]">404 — Page Not Found</p>
      <h1 className="mt-2 font-display text-3xl font-bold text-[#184638] sm:text-4xl">
        We couldn&apos;t find that parcel or page
      </h1>
      <p className="mt-3 text-base text-[#4A5D56]">
        The listing or page you requested may have been moved, removed, or is still awaiting review.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="rounded-xl bg-[#184638] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#12352A]"
        >
          Explore Approved Land
        </Link>
        <Link
          href="/sell"
          className="rounded-xl border border-[#184638] px-5 py-2.5 text-sm font-semibold text-[#184638] hover:bg-[#F1EDE4]"
        >
          List Your Land
        </Link>
      </div>
    </div>
  );
}
