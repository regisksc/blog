import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { Sidenote } from "./sidenote"

describe("Sidenote", () => {
  it("renders a linked checkbox toggle, label, and note body", () => {
    const { container } = render(
      <p>
        Prose text
        <Sidenote>Extra context</Sidenote>
      </p>
    )

    const checkbox = screen.getByRole("checkbox", { name: "Toggle sidenote" })
    const label = container.querySelector("label.blog-sidenote-label")
    const body = screen.getByRole("note")

    expect(label).not.toBeNull()
    expect(label).toHaveAttribute("for", checkbox.id)
    expect(checkbox.id.length).toBeGreaterThan(0)
    expect(body).toHaveTextContent("Extra context")

    expect(checkbox).not.toBeChecked()
    fireEvent.click(checkbox)
    expect(checkbox).toBeChecked()
  })

  it("assigns distinct checkbox ids when rendered multiple times", () => {
    const { container } = render(
      <p>
        One<Sidenote>First note</Sidenote> Two<Sidenote>Second note</Sidenote>
      </p>
    )

    const checkboxes = screen.getAllByRole("checkbox", { name: "Toggle sidenote" })
    const labels = container.querySelectorAll("label.blog-sidenote-label")

    expect(checkboxes).toHaveLength(2)
    expect(labels).toHaveLength(2)
    expect(checkboxes[0].id).not.toBe(checkboxes[1].id)
    expect(labels[0]).toHaveAttribute("for", checkboxes[0].id)
    expect(labels[1]).toHaveAttribute("for", checkboxes[1].id)
  })
})
