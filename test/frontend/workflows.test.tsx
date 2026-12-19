import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  render,
  screen,
  waitFor,
  fireEvent,
  within,
} from "@testing-library/react";
import App from "../../src/App";
import userEvent from "@testing-library/user-event";
import { RecipeEditor } from "../../src/components/RecipeEditor";
import { Notebook } from "../../src/components/Notebook";
import { Auth } from "../../src/components/Auth";
import { api } from "../../src/api";
import type { Dish, Version } from "../../src/types";
vi.mock("../../src/api", () => ({
  api: vi.fn(),
  errorMessage: (e: Error) => e.message,
  native: false,
  photoSource: async (id: string) => `/api/photos/${id}`,
  uploadPhoto: vi.fn(),
  googleSignIn: vi.fn(),
  currentUser: async () => ({
    id: "user",
    email: "cook@example.invalid",
    emailVerified: true,
  }),
  initialize: async () => () => {},
  sessionListener: () => () => {},
  signOut: vi.fn(),
}));
const version: Version = {
  id: "version-1",
  dish_id: "dish-1",
  version_number: 2,
  ingredients: ["flour", "salt"],
  directions: ["Mix", "Bake"],
  notes: "Less salt next time",
  tags: ["bread"],
  status: "in_testing",
  photo_paths: ["photo-1"],
  created_at: "2026-01-01T00:00:00Z",
};
const dish: Dish = {
  id: "dish-1",
  name: "Bread",
  description: "Test loaf",
  status: "in_testing",
  best_version: "version-1",
  best: version,
  created_at: version.created_at,
};
beforeEach(() => {
  vi.mocked(api).mockReset().mockResolvedValue({});
});
describe("recipe migration workflows", () => {
  it('closing the framing dialog does not submit or change the recipe',async()=>{
    const user=userEvent.setup();render(<RecipeEditor dish={dish} version={version} onSaved={async()=>{}} onClose={()=>{}}/>);
    await user.click(screen.getByRole('button',{name:'Adjust framing'}));
    const framing=screen.getByRole('dialog',{name:'Adjust photo framing'});
    await user.click(within(framing).getByRole('button',{name:'Close dialog'}));
    expect(api).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog',{name:'Edit version 2'})).toBeTruthy();
  });
  it("saves adjusted photo framing with the version without modifying its original photo reference", async () => {
    const user = userEvent.setup();
    render(
      <RecipeEditor
        dish={dish}
        version={version}
        onSaved={async () => {}}
        onClose={() => {}}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Adjust framing" }));
    fireEvent.change(
      screen.getByRole("slider", { name: "Vertical position" }),
      { target: { value: "80" } },
    );
    await waitFor(() =>
      expect(
        (
          screen.getByRole("button", {
            name: "Use this framing",
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(false),
    );
    await user.click(screen.getByRole("button", { name: "Use this framing" }));
    await user.click(screen.getByRole("button", { name: "Save recipe" }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith(
        "versions/version-1",
        "PATCH",
        expect.objectContaining({
          photo_paths: ["photo-1"],
          photo_positions: { "photo-1": { x: 50, y: 80 } },
        }),
      ),
    );
    expect(version.photo_positions).toBeUndefined();
  });
  it("opens settings from the account control without adding it to the main navigation", async () => {
    vi.mocked(api).mockImplementation(async (path) =>
      path === "account" ? { restoreAvailable: false, restored: true } : [],
    );
    const user = userEvent.setup();
    render(<App />);
    const navigation = await screen.findByRole("navigation", {
      name: "Main navigation",
    });
    expect(
      within(navigation).queryByRole("button", { name: "Settings" }),
    ).toBeNull();
    await user.click(
      screen.getByRole("button", { name: "Open account settings" }),
    );
    expect(
      screen.getByRole("heading", { name: "Settings", level: 1 }),
    ).toBeTruthy();
  });
  it("creates a new version with reordered ingredients and existing photo references without mutating its base", async () => {
    const user = userEvent.setup(),
      saved = vi.fn().mockResolvedValue(undefined),
      close = vi.fn();
    render(
      <RecipeEditor
        dish={dish}
        version={version}
        fork
        onSaved={saved}
        onClose={close}
      />,
    );
    await user.click(
      screen.getByRole("button", { name: "Move ingredients 2 up" }),
    );
    await user.type(screen.getByLabelText("Testing notes"), " — retry");
    await user.click(screen.getByRole("button", { name: "Save new version" }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith(
        "dishes/dish-1/versions",
        "POST",
        expect.objectContaining({
          base_version_id: "version-1",
          ingredients: ["salt", "flour"],
          directions: ["Mix", "Bake"],
          photo_paths: ["photo-1"],
        }),
      ),
    );
    expect(version.ingredients).toEqual(["flour", "salt"]);
    expect(saved).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledOnce();
  });
  it("does not save an empty recipe or clear the draft after a failed request", async () => {
    const user = userEvent.setup();
    vi.mocked(api).mockRejectedValue(new Error("Connection interrupted"));
    render(<RecipeEditor onClose={() => {}} onSaved={async () => {}} />);
    await user.type(screen.getByLabelText("Recipe name"), "Soup");
    await user.click(screen.getByRole("button", { name: "Save recipe" }));
    expect(api).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("at least one");
    await user.type(screen.getByLabelText("Ingredients 1"), "water");
    await user.type(screen.getByLabelText("Directions 1"), "boil");
    await user.click(screen.getByRole("button", { name: "Save recipe" }));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "Connection interrupted",
      ),
    );
    expect(
      (screen.getByLabelText("Recipe name") as HTMLInputElement).value,
    ).toBe("Soup");
  });
  it("deleting a note asks for confirmation and never submits the note-edit form", async () => {
    const user = userEvent.setup(),
      refresh = vi.fn().mockResolvedValue(undefined);
    render(
      <Notebook
        notes={[
          {
            id: "note-1",
            title: "Loaf",
            content: "Try rye",
            tags: ["bread"],
            created_at: version.created_at,
          },
        ]}
        refresh={refresh}
      />,
    );
    await user.click(screen.getByRole("button", { name: /Loaf/ }));
    await user.click(screen.getByRole("button", { name: "Delete note" }));
    expect(api).not.toHaveBeenCalled();
    await user.click(
      screen.getByRole("button", { name: "Delete", exact: true }),
    );
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith("notes/note-1", "DELETE"),
    );
    expect(api).toHaveBeenCalledTimes(1);
  });
  it("password recovery explains that migrated users need a new login and requests the reset code type", async () => {
    const user = userEvent.setup();
    render(<Auth onSignedIn={async () => {}} />);
    await user.click(screen.getByRole("button", { name: "Forgot password?" }));
    await user.type(screen.getByLabelText("Email"), "cook@example.invalid");
    await user.click(screen.getByRole("button", { name: "Send email code" }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith(
        "auth/email-otp/send-verification-otp",
        "POST",
        { email: "cook@example.invalid", type: "forget-password" },
      ),
    );
    expect(screen.getByRole("status").textContent).toContain(
      "If a new Tweak account exists",
    );
  });
});
