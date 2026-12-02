export async function findMessagesByQuery(gmail, query){
  if(typeof query !== "string" || !query.trim())
    throw new Error("Gmail query is required.");


  const messageIds = new Set();
  let pageToken;

  do {
    const response = await gmail.users.messages.list({
      userId: "me",
      q: `(${query}) -in:trash -in:spam -in:drafts`,
      maxResults: 500,
      pageToken 
    });

    const messages = response.data.messages ?? [];

    for (const message of messages){
      messageIds.add(message.id);
    }

    pageToken = response.data.nextPageToken;
    
    console.log(`Found ${messageIds.size} matching emails ... `);
  } while (pageToken);
  
  return [...messageIds];
}

export async function batchTrashMessages(gmail, messageIds) {
  const batchSize = 1000;
  const deletedIds = [];
  const failedIds = [];

  for (let i = 0; i < messageIds.length; i += batchSize) {
    const batch = messageIds.slice(i, i + batchSize);

    try {
      await gmail.users.messages.batchModify({
        userId: "me",
        requestBody: {
          ids: batch,
          addLabelIds: ["TRASH"],
          removeLabelIds: ["INBOX"]
        }
      });

      deletedIds.push(...batch);

      console.log(
        `Processed ${deletedIds.length}/${messageIds.length} emails`
      );

    } catch (error) {
      failedIds.push(...batch);

      console.error(`Batch failed: ${error.message}`);

      return {
        deletedIds,
        failedIds,
        unprocessedIds: messageIds.slice(i + batchSize)
      };
    }
  }

  // Return results after successful completion
  return {
    deletedIds,
    failedIds,
    unprocessedIds: []
  };
}
