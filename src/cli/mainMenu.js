import readline from "node:readline/promises";
import {
  stdin as input,
  stdout as output
} from "node:process";

import { mockMessages } from "../test/mockMessages.js";

import { listSenderMenu } from "./senderMenu.js";
import { searchMenu } from "./searchMenu.js";
import { statisticsMenu } from "./statisticsMenu.js";

import {
  initializeStatistics
} from "../services/statisticsService.js";

import {
  getMessageBatch
} from "../services/gmailServices.js";

import { queryCleanupMenu } from "./queryCleanupMenu.js";


export async function startMenu(
  gmailClient,
  {
    mockMode = false,
    batchSize = 100
  } = {}
) {
  const rl = readline.createInterface({
    input,
    output
  });

  const messages = mockMode ? [...mockMessages] : [];

  let nextPageToken;
  let hasLoadedMessages = mockMode;

  // Prevent live mode from running without authentication

  if (!mockMode && !gmailClient) {
    rl.close();

    throw new Error("Gmail client is not initialized.");
  }

  // Initialize session statistics

  initializeStatistics(messages);


  // Retrieve another batch of messages

  async function loadMessages() {
    if (mockMode) {
      console.log("Mock messages are already loaded.");
      return;
    }

    if (hasLoadedMessages && !nextPageToken) {
      console.log("No more emails to retrieve.");
      return;
    }

    console.log("\nLoading emails from Gmail...");

    const result = await getMessageBatch(gmailClient, {
      maxResults: batchSize,
      pageToken: nextPageToken
    });

    messages.push(...result.messages);

    nextPageToken = result.nextPageToken;
    hasLoadedMessages = true;

    console.log(
      `Retrieved ${result.messages.length} emails.`
    );

    console.log(
      `Total loaded emails: ${messages.length}`
    );
  }


  // Ensure messages are available before opening menus

  async function ensureMessagesLoaded() {
    if (!hasLoadedMessages) {
      await loadMessages();
    }
  }


  try {
    let running = true;

    while (running) {
      console.log("\n========== Main Menu ==========");

      console.log(
        `Mode: ${mockMode ? "MOCK" : "LIVE"}`
      );

      console.log(`Loaded emails: ${messages.length}`);

      console.log("-------------------------------");

      console.log("1. List emails by sender");
      console.log("2. Search emails");
      console.log("3. View Cleanup Statistics");
      console.log("4. Load more emails");
      console.log("5. Execute Gmail Query");
      console.log("6. Exit");

      const choice = await rl.question(
        "Choose an option: "
      );

      switch (choice.trim()) {

        case "1":
          await ensureMessagesLoaded();

          await listSenderMenu(
            messages,
            rl,
            gmailClient
          );
          break;


        case "2":
          await ensureMessagesLoaded();

          await searchMenu(
            messages,
            rl,
            gmailClient
          );
          break;


        case "3":
          await statisticsMenu(rl);
          break;


        case "4":
          await loadMessages();
          break;

        case "5": 
          await queryCleanupMenu(gmailClient, messages, rl);
          break;
          
        case "6":
          console.log("Goodbye!");

          running = false;
          break;


        default:
          console.log("Invalid option.");
      }
    }

  } finally {
    rl.close();
  }
}
