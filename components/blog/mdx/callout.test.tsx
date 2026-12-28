import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { Callout, type CalloutType } from "./callout"

describe("Callout", () => {
  it("defaults to note type with role=note", () => {
    render(<Callout>Default body</Callout>)
    const note = screen.getByRole("note")
    expect(note).toHaveAttribute("data-callout-type", "note")
    expect(note).toHaveTextContent("NOTE")
    expect(note).toHaveTextContent("Default body")
  })

  it.each<[CalloutType, string]>([
    ["note", "NOTE"],
    ["tip", "TIP"],
    ["warn", "WARN"],
    ["danger", "DANGER"],
  ])("renders %s variant with label %s", (type, label) => {
    render(<Callout type={type}>Body for {type}</Callout>)
    const note = screen.getByRole("note")
    expect(note).toHaveAttribute("data-callout-type", type)
    expect(note).toHaveTextContent(label)
    expect(note).toHaveTextContent(`Body for ${type}`)
  })

  it("renders optional title alongside the label", () => {
    render(
      <Callout type="warn" title="Careful here">
        Details
      </Callout>
    )
    const note = screen.getByRole("note")
    expect(note).toHaveTextContent("WARN")
    expect(note).toHaveTextContent("Careful here")
    expect(note).toHaveTextContent("Details")
  })
})
