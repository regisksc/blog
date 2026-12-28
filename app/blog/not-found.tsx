import Link from "next/link"

export default function BlogNotFound() {
  return (
    <main className="flex flex-col items-center justify-center gap-4 py-24 text-center">
      <p className="font-mono text-2xl text-destructive">404</p>
      <p className="font-mono text-sm text-muted-foreground">no such post here.</p>
      <Link
        href="/blog/"
        className="rounded-sm border border-border bg-card px-4 py-2 font-mono text-sm text-foreground hover:bg-muted"
      >
        cd ../blog
      </Link>
    </main>
  )
}