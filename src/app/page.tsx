/** Minimal landing page for the Next static export root. The extension
 *  action points directly at popup.html; this page exists so the exported
 *  app has a sane entry when opened in a browser preview. */

import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">REdefined</h1>
      <p className="max-w-md text-zinc-600 dark:text-zinc-400">
        Turn selected text on any page into a clear, structured prompt using an LLM — without
        leaving the page.
      </p>
      <nav className="flex gap-4">
        <Link
          href="/popup"
          className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          Open popup
        </Link>
        <Link
          href="/options"
          className="rounded-md bg-zinc-100 px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
        >
          Open options
        </Link>
      </nav>
    </main>
  );
}
