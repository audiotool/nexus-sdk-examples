import { audiotool } from "@audiotool/nexus";
import { insertMorphingHeisenberg } from "./morph";
import "./style.css";
import { appendButton, appendInput, appendP } from "./ui";

// at tells us if a user logged in. It will say "unauthenticated" the first time executing.
const at = await audiotool({
  clientId: "de492211-42ba-436e-9837-7f52597bb31e",
  redirectUrl: "http://127.0.0.1:5173/",
  scope: "project:write",
});

// no user logged in - create a login button that triggers the flow
if (at.status === "unauthenticated") {
  if (at.error) {
    appendP("Login failed: " + at.error.message);
  }
  appendButton("Login", () => at.login());
  throw await new Promise(() => {}); // stop executing here
}

// user logged in - create logout button and display username
appendButton("Logout", () => at.logout());
appendP("logged in as " + at.userName);

const projectInput = appendInput("Paste project URL");
// right-click a preset in the studio's preset browser and select "Copy Preset ID"
const fromInput = appendInput("Paste Heisenberg preset ID 1 (start)");
const toInput = appendInput("Paste Heisenberg preset ID 2 (after 2 bars)");

appendButton("Insert Morphing Heisenberg", async () => {
  try {
    appendP("Fetching presets...");
    const [from, to] = await Promise.all([
      at.presets.get(fromInput.value),
      at.presets.get(toInput.value),
    ]);

    appendP("Opening project...");
    const nexus = await at.open(projectInput.value);
    await nexus.start();

    const morphed = await insertMorphingHeisenberg(nexus, from, to);

    appendP(
      `Inserted a Heisenberg with "${from.meta.displayName}", automating ${morphed.length} parameters to "${to.meta.displayName}":`,
      true
    );
    for (const { name, from, to } of morphed) {
      appendP(`${name}: ${from} → ${to}`);
    }
  } catch (error) {
    appendP("Error: " + (error instanceof Error ? error.message : error));
  }
});
