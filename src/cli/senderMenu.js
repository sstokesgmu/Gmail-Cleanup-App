import {groupBySender} from "../utils/senderUtils.js";
import { viewSenderThreads } from "../cli/senderThreadMenu.js";
import { trashMessages } from "../services/deleteMessages.js";
import { parseIndices } from "../utils/selectionUtils.js";
export async function listSenderMenu(messages, rl, gmail)
{
  
  let isRunning = true;
 
    while(isRunning)
    {
      const senders = groupBySender(messages);
      const numberOfSenders = senders.length; 

      console.log("========= List of Senders ==========");
      console.table(
        senders.map(({name, email, count}) =>
        ({name, email, count}))
      );

      console.log(`Number of senders: ${numberOfSenders}`);
      console.log("1. Pick a sender by index");
      console.log("2. Select and trash all emails from a sender");
      console.log("3. Return to main menu");
      const choice = await rl.question("Choose an option: ");
  
      switch (choice.trim())
      {
        case "1": 
          const input = await rl.question ("Enter sender index: ");
          const index = Number(input);

          if(!Number.isInteger(index) || 
              index < 0 || index >= numberOfSenders || 
              input.trim() === "")
          {
            console.log("Invalid sender index.");
            break;
          }

          // Pass the selectedSender to the next Menu 
          await viewSenderThreads(senders[index],rl, gmail);
          break;
        case "2": {
  const input = await rl.question(
    "Enter sender indices (e.g. 0-3,5): "
  );

  let indices;

  try {
    indices = parseIndices(input, senders.length);
  } catch (error) {
    console.log(error.message);
    break;
  }

  if (indices.length === 0) {
    console.log("No senders selected.");
    break;
  }

  const selectedSenders = indices.map(
    index => senders[index]
  );

  const messageIds = [...new Set(
    selectedSenders.flatMap(sender =>
      sender.messages.map(message => message.id)
    )
  )];

  console.table(
    selectedSenders.map(({ name, email, count }) => ({
      name,
      email,
      count
    }))
  );

  console.log(`Selected senders: ${selectedSenders.length}`);
  console.log(`Selected messages: ${messageIds.length}`);

  const confirmation = await rl.question(
    `Move all ${messageIds.length} messages to Trash? (y/n): `
  );

  if (confirmation.trim().toLowerCase() !== "y") {
    console.log("Deletion cancelled.");
    break;
  }

  const { deletedIds, failedIds } = await trashMessages(
    gmail,
    messageIds
  );

  const deletedSet = new Set(deletedIds);

  for (let i = messages.length - 1; i >= 0; i--) {
    if (deletedSet.has(messages[i].id)) {
      messages.splice(i, 1);
    }
  }

  console.log(`Successfully trashed: ${deletedIds.length}`);
  console.log(`Failed: ${failedIds.length}`);

  break;
}
      case "3":
          
        isRunning = false;
        break;
        default: 
          console.log("Invalid option try again.");
      }
    }
}
