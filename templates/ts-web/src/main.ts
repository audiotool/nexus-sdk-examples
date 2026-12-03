import { audiotool } from "@audiotool/nexus";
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

// create input for project URL
const input = appendInput("Paste project URL");

// allow counting of entities
appendButton("Count Entities", async () => {
  appendP("Counting...");

  // at is the client - open the project as a synced document
  const nexus = await at.open(input.value);

  // start syncing, fetching all current entities
  await nexus.start();

  // count entities per type
  const countMap = new Map<string, number>();
  for (const entity of nexus.queryEntities.get()) {
    countMap.set(entity.entityType, (countMap.get(entity.entityType) ?? 0) + 1);
  }

  // print results
  appendP("Counted " + countMap.size + " entities:", true);
  for (const [entityType, count] of countMap.entries()) {
    const p = document.createElement("p");
    p.textContent = `${entityType}: ${count}`;
    document.body.appendChild(p);
  }
});
