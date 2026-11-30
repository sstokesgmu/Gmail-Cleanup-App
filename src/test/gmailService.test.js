import test from "node:test";
import assert from "node:assert/strict";

import {
  listMessages,
  listAllMessages,
  getMessage,
  getAllMessages
} from "../services/gmailServices.js";

import {
  createMockPaginationClient
} from "../helpers/mockGmailClient.js";

function setup() {
  const mockMessages = [
    {
      id: "1",
      threadId: "t1",
      from: "Amazon <store@amazon.com>",
      subject: "Order confirmation",
      date: "Mon, 23 Nov 2026 10:00:00 +0000",
      snippet: "Your order has been confirmed.",
      labels: ["INBOX", "UNREAD"]
    },
    {
      id: "2",
      threadId: "t2",
      from: "LinkedIn <jobs@linkedin.com>",
      subject: "New job opportunities",
      date: "Tue, 24 Nov 2026 10:00:00 +0000"
    },
    {
      id: "3",
      threadId: "t3",
      from: "Netflix <info@netflix.com>",
      subject: "New releases",
      date: "Wed, 25 Nov 2026 10:00:00 +0000"
    },
    {
      id: "4",
      threadId: "t4",
      from: "Amazon <store@amazon.com>",
      subject: "Package delivered",
      date: "Thu, 26 Nov 2026 10:00:00 +0000"
    },
    {
      id: "5",
      threadId: "t5",
      from: "GitHub <notifications@github.com>",
      subject: "Repository update",
      date: "Fri, 27 Nov 2026 10:00:00 +0000"
    }
  ];

  return createMockPaginationClient(mockMessages);
}


// ==========================================
// BASIC MESSAGE RETRIEVAL
// ==========================================


// TEST 1: Retrieve a single page of messages

test("Retrieve a single page of messages", async () => {
  const { gmail, listCalls } = setup();

  const result = await listMessages(gmail, {
    maxResults: 2
  });

  assert.equal(result.messages.length, 2);

  assert.deepEqual(result.messages, [
    { id: "1", threadId: "t1" },
    { id: "2", threadId: "t2" }
  ]);

  assert.equal(result.nextPageToken, "2");
  assert.equal(result.resultSizeEstimate, 5);

  assert.equal(listCalls.length, 1);
  assert.equal(listCalls[0].maxResults, 2);
  assert.equal(listCalls[0].userId, "me");
});


// TEST 2: Retrieve all messages across multiple pages

test("Retrieve all messages across multiple pages", async () => {
  const { gmail, listCalls } = setup();

  const result = await listAllMessages(gmail, {
    maxResults: 2
  });

  assert.equal(result.length, 5);

  assert.deepEqual(
    result.map(message => message.id),
    ["1", "2", "3", "4", "5"]
  );

  assert.equal(listCalls.length, 3);

  assert.deepEqual(
    listCalls.map(call => call.pageToken),
    [undefined, "2", "4"]
  );

  assert.ok(
    listCalls.every(call => call.maxResults === 2)
  );
});


// TEST 3: Retrieve messages using default page size

test("Retrieve messages using default page size", async () => {
  const { gmail, listCalls } = setup();

  const result = await listMessages(gmail);

  assert.equal(result.messages.length, 5);
  assert.equal(listCalls[0].maxResults, 100);
});


// TEST 4: Retrieve a specific page using a page token

test("Retrieve a specific page using a page token", async () => {
  const { gmail, listCalls } = setup();

  const result = await listMessages(gmail, {
    maxResults: 2,
    pageToken: "2"
  });

  assert.deepEqual(
    result.messages.map(message => message.id),
    ["3", "4"]
  );

  assert.equal(result.nextPageToken, "4");
  assert.equal(listCalls[0].pageToken, "2");
});


// ==========================================
// PAGINATION EDGE CASES
// ==========================================


// TEST 5: Handle an empty mailbox

test("Handle an empty mailbox", async () => {
  const { gmail, listCalls } =
    createMockPaginationClient([]);

  const result = await listAllMessages(gmail);

  assert.deepEqual(result, []);
  assert.equal(listCalls.length, 1);
});


// TEST 6: Page size larger than mailbox

test("Handle a page size larger than the mailbox", async () => {
  const { gmail, listCalls } = setup();

  const result = await listMessages(gmail, {
    maxResults: 100
  });

  assert.equal(result.messages.length, 5);
  assert.equal(result.nextPageToken, null);
  assert.equal(listCalls.length, 1);
});


// TEST 7: Mailbox exactly matches page size

test("Handle a mailbox that exactly matches the page size", async () => {
  const { gmail, listCalls } = setup();

  const result = await listAllMessages(gmail, {
    maxResults: 5
  });

  assert.equal(result.length, 5);
  assert.equal(listCalls.length, 1);
});


// TEST 8: Partially filled final page

test("Handle a partially filled final page", async () => {
  const { gmail } = setup();

  const result = await listMessages(gmail, {
    maxResults: 2,
    pageToken: "4"
  });

  assert.equal(result.messages.length, 1);
  assert.equal(result.messages[0].id, "5");
  assert.equal(result.nextPageToken, null);
});


// TEST 9: No duplicate or missing messages

test("Ensure no duplicate or missing messages across pages", async () => {
  const { gmail } = setup();

  const result = await listAllMessages(gmail, {
    maxResults: 1
  });

  const ids = result.map(message => message.id);
  const uniqueIds = new Set(ids);

  assert.equal(ids.length, 5);
  assert.equal(uniqueIds.size, 5);

  assert.deepEqual(
    uniqueIds,
    new Set(["1", "2", "3", "4", "5"])
  );
});


// TEST 10: Pagination termination

test("Ensure pagination stops when no nextPageToken exists", async () => {
  const { gmail, listCalls } = setup();

  const result = await listAllMessages(gmail, {
    maxResults: 3
  });

  assert.equal(result.length, 5);
  assert.equal(listCalls.length, 2);

  assert.deepEqual(
    listCalls.map(call => call.pageToken),
    [undefined, "3"]
  );
});


// ==========================================
// SEARCH QUERY HANDLING
// ==========================================


// TEST 11: Default Gmail query

test("Forward the default Gmail search query", async () => {
  const { gmail, listCalls } = setup();

  await listMessages(gmail);

  assert.equal(
    listCalls[0].q,
    "-in:trash -in:spam -in:sent -in:drafts"
  );
});


// TEST 12: Custom Gmail query

test("Forward a custom Gmail search query", async () => {
  const { gmail, listCalls } = setup();

  await listMessages(gmail, {
    query: "from:amazon.com"
  });

  assert.equal(
    listCalls[0].q,
    "from:amazon.com"
  );
});


// TEST 13: Preserve query across pages

test("Preserve search query across multiple pages", async () => {
  const { gmail, listCalls } = setup();

  const query = "older_than:30d";

  await listAllMessages(gmail, {
    maxResults: 2,
    query
  });

  assert.equal(listCalls.length, 3);

  assert.ok(
    listCalls.every(call => call.q === query)
  );
});


// ==========================================
// INPUT VALIDATION
// ==========================================


// TEST 14: Reject zero page size

test("Reject a page size of zero", async () => {
  const { gmail, listCalls } = setup();

  await assert.rejects(
    () => listMessages(gmail, {
      maxResults: 0
    })
  );

  assert.equal(listCalls.length, 0);
});


// TEST 15: Reject negative page size

test("Reject a negative page size", async () => {
  const { gmail, listCalls } = setup();

  await assert.rejects(
    () => listMessages(gmail, {
      maxResults: -10
    })
  );

  assert.equal(listCalls.length, 0);
});


// TEST 16: Reject page size greater than 500

test("Reject a page size greater than 500", async () => {
  const { gmail, listCalls } = setup();

  await assert.rejects(
    () => listMessages(gmail, {
      maxResults: 501
    })
  );

  assert.equal(listCalls.length, 0);
});


// TEST 17: Reject non-integer page size

test("Reject a non-integer page size", async () => {
  const { gmail, listCalls } = setup();

  await assert.rejects(
    () => listMessages(gmail, {
      maxResults: 2.5
    })
  );

  assert.equal(listCalls.length, 0);
});


// TEST 18: Reject non-numeric page size

test("Reject a non-numeric page size", async () => {
  const { gmail, listCalls } = setup();

  await assert.rejects(
    () => listMessages(gmail, {
      maxResults: "invalid"
    })
  );

  assert.equal(listCalls.length, 0);
});


// ==========================================
// API ERROR HANDLING
// ==========================================


// TEST 19: Failed API request

test("Handle a failed listMessages API request", async () => {
  const { gmail } = setup();

  gmail.users.messages.list = async () => {
    throw new Error("Gmail API unavailable");
  };

  await assert.rejects(
    () => listMessages(gmail),
    /Gmail API unavailable/
  );
});


// TEST 20: API failure during pagination

test("Handle an API failure during pagination", async () => {
  const { gmail } = setup();

  const originalList = gmail.users.messages.list;

  let requestCount = 0;

  gmail.users.messages.list = async options => {
    requestCount++;

    if (requestCount === 2) {
      throw new Error("Pagination request failed");
    }

    return originalList(options);
  };

  await assert.rejects(
    () => listAllMessages(gmail, {
      maxResults: 2
    }),
    /Pagination request failed/
  );

  assert.equal(requestCount, 2);
});


// TEST 21: Missing messages property

test("Handle a response with no messages property", async () => {
  const { gmail } = setup();

  gmail.users.messages.list = async () => ({
    data: {
      resultSizeEstimate: 0
    }
  });

  const result = await listMessages(gmail);

  assert.deepEqual(result.messages, []);
  assert.equal(result.nextPageToken, null);
});


// ==========================================
// INDIVIDUAL MESSAGE METADATA
// ==========================================


// TEST 22: Retrieve individual message

test("Retrieve an individual message by ID", async () => {
  const { gmail, getCalls } = setup();

  const result = await getMessage(gmail, "1");

  assert.equal(result.id, "1");
  assert.equal(result.threadId, "t1");

  assert.equal(getCalls.length, 1);
  assert.equal(getCalls[0].id, "1");
  assert.equal(getCalls[0].userId, "me");
});


// TEST 23: Retrieve email headers

test("Retrieve sender, subject, and date headers", async () => {
  const { gmail } = setup();

  const result = await getMessage(gmail, "1");

  assert.equal(
    result.from,
    "Amazon <store@amazon.com>"
  );

  assert.equal(
    result.subject,
    "Order confirmation"
  );

  assert.equal(
    result.date,
    "Mon, 23 Nov 2026 10:00:00 +0000"
  );
});


// TEST 24: Retrieve message snippet

test("Retrieve message snippet", async () => {
  const { gmail } = setup();

  const result = await getMessage(gmail, "1");

  assert.equal(
    result.snippet,
    "Your order has been confirmed."
  );
});


// TEST 25: Retrieve message labels

test("Retrieve message labels", async () => {
  const { gmail } = setup();

  const result = await getMessage(gmail, "1");

  assert.deepEqual(
    result.labels,
    ["INBOX", "UNREAD"]
  );
});


// TEST 26: Missing message headers

test("Handle missing message headers", async () => {
  const { gmail } = setup();

  gmail.users.messages.get = async () => ({
    data: {
      id: "1",
      threadId: "t1",
      snippet: "",
      labelIds: [],
      payload: {
        headers: []
      }
    }
  });

  const result = await getMessage(gmail, "1");

  assert.equal(result.id, "1");
  assert.equal(result.threadId, "t1");

  assert.equal(typeof result.from, "string");
  assert.equal(typeof result.subject, "string");
  assert.equal(typeof result.date, "string");
});


// TEST 27: Nonexistent message ID

test("Reject a nonexistent message ID", async () => {
  const { gmail } = setup();

  await assert.rejects(
    () => getMessage(gmail, "999"),
    /Message 999 not found/
  );
});


// TEST 28: Missing message ID

test("Reject a missing message ID", async () => {
  const { gmail, getCalls } = setup();

  await assert.rejects(
    () => getMessage(gmail)
  );

  assert.equal(getCalls.length, 0);
});


// ==========================================
// FULL MAILBOX RETRIEVAL
// ==========================================


// TEST 29: Retrieve metadata across multiple pages

test("Retrieve metadata for all messages across multiple pages", async () => {
  const { gmail, listCalls, getCalls } = setup();

  const result = await getAllMessages(gmail, {
    maxResults: 2
  });

  assert.equal(result.length, 5);
  assert.equal(listCalls.length, 3);
  assert.equal(getCalls.length, 5);

  assert.deepEqual(
    result.map(message => message.id),
    ["1", "2", "3", "4", "5"]
  );

  assert.equal(
    result[0].subject,
    "Order confirmation"
  );

  assert.equal(
    result[4].subject,
    "Repository update"
  );
});


// TEST 30: Empty mailbox metadata retrieval

test("Handle an empty mailbox without metadata requests", async () => {
  const { gmail, listCalls, getCalls } =
    createMockPaginationClient([]);

  const result = await getAllMessages(gmail);

  assert.deepEqual(result, []);
  assert.equal(listCalls.length, 1);
  assert.equal(getCalls.length, 0);
});


// TEST 31: Retrieve each message exactly once

test("Verify each message is retrieved exactly once", async () => {
  const { gmail, getCalls } = setup();

  await getAllMessages(gmail, {
    maxResults: 2
  });

  const retrievedIds = getCalls.map(
    call => call.id
  );

  assert.equal(retrievedIds.length, 5);
  assert.equal(new Set(retrievedIds).size, 5);

  assert.deepEqual(
    new Set(retrievedIds),
    new Set(["1", "2", "3", "4", "5"])
  );
});


// TEST 32: Failed metadata request

test("Handle a failed individual metadata request", async () => {
  const { gmail } = setup();

  const originalGet = gmail.users.messages.get;

  gmail.users.messages.get = async options => {
    if (options.id === "3") {
      throw new Error("Metadata retrieval failed");
    }

    return originalGet(options);
  };

  await assert.rejects(
    () => getAllMessages(gmail, {
      maxResults: 2
    }),
    /Metadata retrieval failed/
  );
});


// TEST 33: Verify normalized message structure

test("Verify normalized message structure", async () => {
  const { gmail } = setup();

  const result = await getAllMessages(gmail);

  for (const message of result) {
    assert.equal(typeof message.id, "string");
    assert.equal(typeof message.threadId, "string");
    assert.equal(typeof message.from, "string");
    assert.equal(typeof message.subject, "string");
    assert.equal(typeof message.date, "string");
    assert.equal(typeof message.snippet, "string");

    assert.ok(Array.isArray(message.labels));
  }
});
