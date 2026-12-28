export const OG_WIDTH: number
export const OG_HEIGHT: number

export interface OgMarkupInput {
  prompt: string
  eyebrow: string
  title: string
  subtitle: string
  tags?: string[]
  siteHost: string
  footerPath?: string
  footerMeta?: string
}

export function buildOgMarkup(input: OgMarkupInput): Record<string, unknown>

export interface GenerateOgImagesOptions {
  contentDir?: string
  outDir?: string
  now?: Date
}

export function generateOgImages(options?: GenerateOgImagesOptions): Promise<string[]>
