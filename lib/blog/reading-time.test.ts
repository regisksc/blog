import { describe, expect, it } from "vitest"
import { estimateReadingMinutes } from "./reading-time"

describe("estimateReadingMinutes", () => {
  it("returns at least 1 minute for empty/short content", () => {
    expect(estimateReadingMinutes("")).toBe(1)
    expect(estimateReadingMinutes("one")).toBe(1)
  })

  it("computes ceil(words / 200)", () => {
    // 200 words -> 1 min
    const twoHundred = Array.from({ length: 200 }, (_, i) => `word${i}`).join(" ")
    expect(estimateReadingMinutes(twoHundred)).toBe(1)
    // 201 words -> 2 min
    const twoHundredOne = `${twoHundred} extra`
    expect(estimateReadingMinutes(twoHundredOne)).toBe(2)
  })
})