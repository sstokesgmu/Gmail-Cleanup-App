import { authenticate } from "./auth/googleAuth.js";

import {
  createGmailClient,
  getProfile
} from "./services/gmailServices.js";

import { startMenu } from "./cli/mainMenu.js";


async function main() {
  console.log("====================================");
  console.log("          GMAIL CLEANER             ");
  console.log("====================================");

  try {
    const mockMode = process.env.MOCK_MODE === "true";

    if (mockMode) {
      console.log("Running in MOCK Mode\n");

      await startMenu(null, {
        mockMode: true
      });

      return;
    }


    // Step 1: Authenticate

    console.log("Authenticating with Gmail...\n");

    const auth = await authenticate();


    // Step 2: Create Gmail client

    const gmail = createGmailClient(auth);


    // Step 3: Retrieve account profile

    const profile = await getProfile(gmail);

    console.log("Successfully connected to Gmail!\n");

    console.table({
      email: profile.emailAddress,
      totalMessages: profile.messagesTotal,
      totalThreads: profile.threadsTotal
    });


    // Step 4: Start the interactive menu

    await startMenu(gmail, {
      mockMode: false,
      batchSize: 100
    });


  } catch (error) {
    console.error("Application error:", error.message);
    console.error("Stack trace:", error.stack);

    process.exitCode = 1;
  }
}


main();
