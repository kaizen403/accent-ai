import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { AccentPicker } from "./accent-picker";
import { useAppStore } from "@/lib/store";
import type { AccentCatalog } from "@accent-ai/shared";

const INITIAL_STATE = useAppStore.getState();

beforeEach(() => {
  useAppStore.setState(INITIAL_STATE, true);
});

const makeCatalog = (): AccentCatalog => ({
  accents: [
    {
      id: "british",
      label: "British",
      voices: [
        { voiceId: "v-brit-f", name: "Charlotte", gender: "female" },
        { voiceId: "v-brit-m", name: "James", gender: "male" },
      ],
    },
    {
      id: "american",
      label: "American",
      voices: [
        { voiceId: "v-amer-f", name: "Aria", gender: "female" },
        { voiceId: "v-amer-m", name: "Ryan", gender: "male" },
      ],
    },
    {
      id: "australian",
      label: "Australian",
      voices: [
        { voiceId: "v-aus-f", name: "Matilda", gender: "female" },
        { voiceId: "v-aus-m", name: "William", gender: "male" },
      ],
    },
    {
      id: "indian",
      label: "Indian",
      voices: [
        { voiceId: "v-ind-f", name: "Priya", gender: "female" },
        { voiceId: "v-ind-m", name: "Arjun", gender: "male" },
      ],
    },
  ],
});

const getAccentRadioGroup = () => screen.getByRole("radiogroup", { name: "Accent" });
const getAccentCards = () => within(getAccentRadioGroup()).getAllByRole("radio");

describe("AccentPicker", () => {
  it("renders 4 accent radio cards", () => {
    render(<AccentPicker />);
    expect(getAccentCards()).toHaveLength(4);
  });

  it("default selected card is 'british' (aria-checked=true)", () => {
    render(<AccentPicker />);
    const cards = getAccentCards();
    const britishCard = cards.find(
      (r) => r.getAttribute("aria-checked") === "true"
    );
    expect(britishCard).toBeDefined();
    expect(britishCard?.textContent).toContain("British");
  });

  it("clicking another accent card updates store and marks it checked", () => {
    render(<AccentPicker />);
    const cards = getAccentCards();
    const americanCard = cards.find((r) => r.textContent?.includes("American"));
    expect(americanCard).toBeDefined();

    fireEvent.click(americanCard!);

    expect(useAppStore.getState().selectedAccent).toBe("american");
    expect(americanCard?.getAttribute("aria-checked")).toBe("true");
  });

  it("renders Female and Male toggle items", () => {
    render(<AccentPicker />);
    expect(screen.getByRole("radio", { name: "Female voice" })).toBeDefined();
    expect(screen.getByRole("radio", { name: "Male voice" })).toBeDefined();
  });

  it("clicking Male toggle updates store selectedGender to male", () => {
    render(<AccentPicker />);
    const maleToggle = screen.getByRole("radio", { name: "Male voice" });
    fireEvent.click(maleToggle);
    expect(useAppStore.getState().selectedGender).toBe("male");
  });

  it("clicking Female toggle updates store selectedGender to female", () => {
    useAppStore.getState().setGender("male");
    render(<AccentPicker />);
    const femaleToggle = screen.getByRole("radio", { name: "Female voice" });
    fireEvent.click(femaleToggle);
    expect(useAppStore.getState().selectedGender).toBe("female");
  });

  it("shows voice name on selected card when catalog is loaded", () => {
    useAppStore.getState().setCatalog(makeCatalog());
    render(<AccentPicker />);
    const matches = screen.getAllByText("Charlotte");
    expect(matches.length).toBeGreaterThanOrEqual(1);
  });

  it("shows male voice name when gender is male and catalog loaded", () => {
    useAppStore.getState().setCatalog(makeCatalog());
    useAppStore.getState().setGender("male");
    render(<AccentPicker />);
    const matches = screen.getAllByText("James");
    expect(matches.length).toBeGreaterThanOrEqual(1);
  });

  it("shows voice name in footer when catalog loaded", () => {
    useAppStore.getState().setCatalog(makeCatalog());
    render(<AccentPicker />);
    const footer = screen.getByText("Voice:").closest("p");
    expect(footer?.textContent).toContain("Charlotte");
  });

  it("switching accent updates which card is aria-checked", () => {
    render(<AccentPicker />);
    const australianCard = getAccentCards().find((r) =>
      r.textContent?.includes("Australian")
    );
    fireEvent.click(australianCard!);

    const checkedCards = getAccentCards().filter(
      (r) => r.getAttribute("aria-checked") === "true"
    );
    expect(checkedCards).toHaveLength(1);
    expect(checkedCards[0].textContent).toContain("Australian");
  });

  it("renders the accent-picker container with data-testid", () => {
    render(<AccentPicker />);
    expect(screen.getByTestId("accent-picker")).toBeDefined();
  });
});
