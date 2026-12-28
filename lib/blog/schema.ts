import { z } from "zod"
import { postFrontmatterSchema } from "./post-core.mjs"

export { postFrontmatterSchema }
export type PostFrontmatter = z.infer<typeof postFrontmatterSchema>
