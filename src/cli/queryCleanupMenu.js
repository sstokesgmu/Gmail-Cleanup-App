import {
  findMessagesByQuery,
  batchTrashMessages
} from "../services/queryCleanupService.js";

export async function queryCleanupMenu(gmail, messages, rl) {
  console.log("\n========== Gmail Query Cleanup ==========");

  console.log("Example queries:");
  console.log("older_than:5y");
  console.log("category:promotions older_than:1y");
  console.log("from:example.com");
  console.log("before:2020/01/01");

  const query = (
    await rl.question("\nEnter Gmail query: ")
  ).trim();

  if (!query) {
    console.log("Query cannot be empty.");
    return;
  }

  try {
    const messageIds = await findMessagesByQuery(gmail, query);

    console.log(`\nQuery: ${query}`);
    console.log(`Matching emails: ${messageIds.length}`);

    if (messageIds.length === 0) {
      return;
    }

    const confirmation = await rl.question(
      `Type TRASH to move ${messageIds.length} emails to Trash: `
    );

    if (confirmation.trim() !== "TRASH") {
      console.log("Cleanup cancelled.");
      return;
    }

    const {
      deletedIds,
      failedIds,
      unprocessedIds
    } = await batchTrashMessages(gmail, messageIds);

    // Update locally loaded messages
    const deletedSet = new Set(deletedIds);

    for (let i = messages.length - 1; i >= 0; i--) {
      if (deletedSet.has(messages[i].id)) {
        messages.splice(i, 1);
      }
    }

    console.log("\n========== Cleanup Results ==========");
    console.log(`Successful requests for: ${deletedIds.length} emails`);
    console.log(`Failed: ${failedIds.length}`);
    console.log(`Unprocessed: ${unprocessedIds.length}`);

  } catch (error) {
    console.error(`Query cleanup failed: ${error.message}`);
  }
}
