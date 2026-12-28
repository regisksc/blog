import { render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { Diagram } from "./diagram"

const mockInitialize = vi.fn()
const mockRender = vi.fn()

vi.mock("mermaid", () => ({
  default: {
    initialize: (...args: unknown[]) => mockInitialize(...args),
    render: (...args: unknown[]) => mockRender(...args),
  },
}))

const SAMPLE_CHART = "graph TD\n  A[Offline] --> B[Synced]"

describe("Diagram", () => {
  beforeEach(() => {
    mockInitialize.mockReset()
    mockRender.mockReset()
  })

  it("renders a <pre> labeled diagram before mermaid resolves", () => {
    mockRender.mockReturnValue(new Promise(() => {}))
    render(<Diagram chart={SAMPLE_CHART} />)

    const pre = screen.getByLabelText("diagram", { selector: "pre" })
    expect(pre).toBeInTheDocument()
    expect(pre).toHaveTextContent("Offline")
    expect(pre).toHaveAttribute("data-enhanced", "true")
    expect(screen.getByText("diagram")).toBeInTheDocument()
  })

  it("initializes mermaid with strict security and renders returned SVG", async () => {
    mockRender.mockResolvedValue({
      svg: '<svg data-testid="mermaid-svg"><text>A to B</text></svg>',
    })

    render(<Diagram chart={SAMPLE_CHART} />)

    await waitFor(() => {
      expect(screen.getByTestId("mermaid-svg")).toBeInTheDocument()
    })

    expect(mockInitialize).toHaveBeenCalledWith(
      expect.objectContaining({
        startOnLoad: false,
        securityLevel: "strict",
        theme: "base",
        themeVariables: expect.any(Object),
      })
    )
    expect(mockRender).toHaveBeenCalledWith(
      expect.stringMatching(/^mermaid-[a-zA-Z0-9_-]+$/),
      SAMPLE_CHART
    )
    expect(
      screen.queryByLabelText("diagram", { selector: "pre" })
    ).not.toBeInTheDocument()
  })

  it("keeps the <pre> fallback and shows a short error line when render fails", async () => {
    mockRender.mockRejectedValue(new Error("syntax error"))

    render(<Diagram chart={SAMPLE_CHART} />)

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Diagram could not be rendered."
      )
    })

    const pre = screen.getByLabelText("diagram", { selector: "pre" })
    expect(pre).toBeInTheDocument()
    expect(pre).toHaveTextContent("Offline")
  })
})
