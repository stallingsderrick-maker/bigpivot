import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg px-4 py-24 text-center">
      <h1 className="text-3xl font-extrabold text-navy">Not found</h1>
      <p className="mt-2 text-slate-600">That page, contractor, or reference link doesn&apos;t exist (or isn&apos;t verified yet).</p>
      <Link href="/" className="btn-primary mt-6">Back home</Link>
    </div>
  );
}
