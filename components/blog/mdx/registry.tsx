// Every component usable in posts must be listed here; adding one requires a test.
import type { MDXComponents } from "mdx/types"
import { Callout } from "./callout"
import { Diagram } from "./diagram"
import { OfflineQueueDemo } from "./demos/offline-queue-demo"
import { Sidenote } from "./sidenote"

export const mdxComponents: MDXComponents = {
  Callout,
  Sidenote,
  Diagram,
  OfflineQueueDemo,
}
