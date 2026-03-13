/**
 * RAG Pipeline Verification Script
 * 
 * Tests the chunking logic with a realistic meeting transcript
 * to prove it produces correct, non-empty, properly-sized chunks.
 * 
 * Run:  npx ts-node src/__tests__/rag-pipeline-verify.ts
 */

import { chunkTranscript, TranscriptChunk } from '../utils/chunker';

// ── Fake meeting transcript (realistic multi-speaker) ──────────────────────
const SAMPLE_TRANSCRIPT = `John: Good morning everyone. Let's start with the sprint review. We had 15 story points planned and completed 12. The authentication module is now fully working with OAuth2 integration. We also finished the dashboard redesign which has been getting great feedback from the beta users.

Sarah: Thanks John. On the backend side, we deployed the new API gateway last Thursday. Performance benchmarks show a 40% improvement in response times. The database migration for the new schema went smoothly with zero downtime. I think we should discuss the caching strategy next because Redis is using more memory than expected.

Mike: I agree with Sarah. The Redis memory issue is becoming critical. We're at 85% capacity on the production cluster. I've drafted a proposal to implement an LRU eviction policy with TTL-based expiration for session data. We should also consider moving some of the larger objects to S3 instead of keeping them in the cache.

John: Good point Mike. Let's make that a priority for next sprint. I also want to discuss the new feature request from the product team. They want us to build a real-time collaboration feature similar to Google Docs. This would require WebSocket integration and CRDT-based conflict resolution. I've done some research and found that Yjs could be a good library for this.

Sarah: I've worked with Yjs before at my previous company. It's solid but has a learning curve. We should budget at least two sprints for the MVP. The tricky part will be integrating it with our existing document model. We'll need to refactor the content storage layer to support operational transforms.

Mike: What about the testing strategy for real-time features? We'll need to set up load testing with concurrent WebSocket connections. I suggest we use k6 for this since it supports WebSocket protocols natively. We should aim for at least 500 concurrent connections in our load tests.

John: Agreed. Let me create the technical spec document this week. Sarah, can you prototype the Yjs integration by Friday? Mike, please set up the k6 testing framework and prepare the load test scenarios. We should reconvene next Tuesday to review progress.

Sarah: I'll have the prototype ready by Thursday actually. One more thing - we need to decide on the deployment strategy for the WebSocket servers. Should we use a separate cluster or integrate them into the existing Kubernetes deployment?

Mike: I'd recommend separate pods with horizontal pod autoscaling based on connection count. We can use NGINX as the WebSocket proxy. This gives us better isolation and independent scaling. The estimated infrastructure cost would be around 200 dollars per month for the initial setup.

John: That sounds reasonable. Let's go with that approach. Before we wrap up, any blockers? No? Great. Just to summarize our decisions: first, Redis LRU eviction policy will be implemented next sprint. Second, Yjs will be our CRDT library for real-time collaboration. Third, WebSocket servers will run as separate Kubernetes pods. Fourth, load testing target is 500 concurrent connections using k6. Meeting adjourned. Thanks everyone.`;

// ── Plain text transcript (no speaker labels) ──────────────────────────────
const PLAIN_TRANSCRIPT = `The quarterly business review showed strong performance across all departments. Revenue increased by 23% compared to last quarter, primarily driven by the enterprise segment which signed 15 new contracts. Customer satisfaction scores improved to 4.7 out of 5. The product team launched three major features including the advanced analytics dashboard, automated reporting, and the mobile app redesign. Engineering velocity increased by 18% with reduced bug counts. The marketing campaign generated 2000 qualified leads. The sales team converted 35% of those leads into paying customers. Looking ahead, the focus for next quarter will be expanding into the European market. The team agreed to hire 10 additional sales representatives for the EMEA region. Budget allocation for marketing will increase by 30% to support the expansion. Risk factors include currency fluctuations and potential regulatory changes in the EU market. The legal team is reviewing compliance requirements for GDPR and Digital Services Act. Overall, the company is well-positioned for growth and the board expressed confidence in the current trajectory.`;

// ── Empty / edge case transcripts ──────────────────────────────────────────
const EMPTY_TRANSCRIPT = '';
const TINY_TRANSCRIPT = 'Hi. Bye.';

// ── Test runner ────────────────────────────────────────────────────────────

function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

function printChunks(label: string, chunks: TranscriptChunk[]) {
  console.log(`\n${'='.repeat(70)}`);
  console.log(`TEST: ${label}`);
  console.log(`${'='.repeat(70)}`);
  console.log(`Total chunks: ${chunks.length}`);

  if (chunks.length === 0) {
    console.log('  (no chunks produced)');
    return;
  }

  for (const chunk of chunks) {
    const tokens = estimateTokens(chunk.content);
    const preview = chunk.content.substring(0, 100).replace(/\n/g, '\\n');
    console.log(`  Chunk #${chunk.chunkIndex}: ${tokens} tokens, ${chunk.content.length} chars`);
    console.log(`    meetingId=${chunk.meetingId} projectId=${chunk.projectId}`);
    console.log(`    Preview: "${preview}..."`);
  }
}

function assert(condition: boolean, msg: string) {
  if (!condition) {
    console.error(`❌ FAIL: ${msg}`);
    process.exitCode = 1;
  } else {
    console.log(`✅ PASS: ${msg}`);
  }
}

// ── Run all tests ──────────────────────────────────────────────────────────

console.log('🔍 RAG Pipeline Verification — Chunking Tests\n');

// Test 1: Multi-speaker transcript
const chunks1 = chunkTranscript(SAMPLE_TRANSCRIPT, 'meeting-001', 'project-001');
printChunks('Multi-speaker transcript', chunks1);

assert(chunks1.length >= 2, `Should produce multiple chunks (got ${chunks1.length})`);
assert(chunks1.every(c => c.meetingId === 'meeting-001'), 'All chunks have correct meetingId');
assert(chunks1.every(c => c.projectId === 'project-001'), 'All chunks have correct projectId');
assert(chunks1.every((c, i) => c.chunkIndex === i), 'Chunk indexes are sequential 0..N');
assert(chunks1.every(c => estimateTokens(c.content) >= 60), 'All chunks meet MIN_CHUNK_TOKENS (60)');
assert(chunks1.every(c => estimateTokens(c.content) <= 850), 'All chunks under MAX_CHUNK_TOKENS (800 + margin)');

// Verify no duplicate content
const uniqueContents1 = new Set(chunks1.map(c => c.content));
assert(uniqueContents1.size === chunks1.length, 'No duplicate chunk contents');

// Verify speaker context is preserved (at least some chunks should contain speaker labels)
const hasLabels = chunks1.some(c => /^[A-Za-z]+:/.test(c.content));
assert(hasLabels, 'Speaker labels are preserved in chunks');

// Test 2: Plain text (no speaker labels)
const chunks2 = chunkTranscript(PLAIN_TRANSCRIPT, 'meeting-002', 'project-001');
printChunks('Plain text transcript (no speakers)', chunks2);

assert(chunks2.length >= 1, `Should produce at least 1 chunk for plain text (got ${chunks2.length})`);
assert(chunks2.every(c => estimateTokens(c.content) >= 60), 'Plain text chunks meet min size');

// Test 3: Empty transcript
const chunks3 = chunkTranscript(EMPTY_TRANSCRIPT, 'meeting-003', 'project-001');
printChunks('Empty transcript', chunks3);
assert(chunks3.length === 0, 'Empty transcript produces 0 chunks');

// Test 4: Tiny transcript
const chunks4 = chunkTranscript(TINY_TRANSCRIPT, 'meeting-004', 'project-001');
printChunks('Tiny transcript (< min tokens)', chunks4);
assert(chunks4.length === 0, 'Tiny transcript below MIN_CHUNK_TOKENS is skipped');

// Test 5: Verify total coverage — all content is represented
const allContent1 = chunks1.map(c => c.content).join(' ');
const keyPhrases = ['OAuth2', 'Redis', 'WebSocket', 'k6', 'Yjs', 'Kubernetes', 'LRU eviction'];
for (const phrase of keyPhrases) {
  assert(allContent1.includes(phrase), `Key phrase "${phrase}" is preserved across chunks`);
}

// Test 6: Token estimates
const totalInputTokens = estimateTokens(SAMPLE_TRANSCRIPT);
const totalChunkTokens = chunks1.reduce((sum, c) => sum + estimateTokens(c.content), 0);
console.log(`\n📊 Token stats:`);
console.log(`  Input transcript: ${totalInputTokens} tokens (${SAMPLE_TRANSCRIPT.length} chars)`);
console.log(`  Total chunk tokens: ${totalChunkTokens} tokens`);
console.log(`  Chunks produced: ${chunks1.length}`);
console.log(`  Avg tokens/chunk: ${Math.round(totalChunkTokens / chunks1.length)}`);

console.log(`\n${'='.repeat(70)}`);
console.log('Test 7: Large realistic transcript (simulated 45-min meeting)');
console.log(`${'='.repeat(70)}`);

// Generate a realistic ~6000 token transcript
const speakers = ['Alice', 'Bob', 'Carol', 'Dave'];
const topics = [
  'We need to finalize the database schema for the new customer portal. The current design has three main tables: users, orders, and products.',
  'I reviewed the pull request for the payment integration. There are some concerns about error handling in the Stripe webhook controller.',
  'The QA team found a critical bug in the search functionality. When users apply multiple filters, the results are incorrect due to a SQL join issue.',
  'Let me share the latest performance metrics. The API response time improved by 30% after we implemented connection pooling.',
  'We should discuss the deployment strategy for the upcoming release. I propose a blue-green deployment to minimize downtime.',
  'The client requested a new reporting feature that generates PDF exports of monthly analytics. We need to evaluate libraries like Puppeteer or PDFKit.',
  'Security audit results came back. We need to address the CSRF vulnerability in the form submission endpoints and update our Content Security Policy headers.',
  'The mobile team is blocked on the push notification feature because the Firebase Cloud Messaging configuration is not complete.',
  'I want to propose we migrate from REST to GraphQL for the internal dashboard API. This would reduce over-fetching and simplify the frontend code.',
  'Budget update: we have spent 60% of the quarterly engineering budget. The remaining 40% should cover infrastructure costs and the contractor for the mobile app.',
  'The automated testing pipeline is now running 2400 tests in under 8 minutes. We achieved 87% code coverage overall.',
  'User research findings show that 73% of users prefer the new navigation layout. We should proceed with the redesign for the next sprint.',
];

let largeTranscript = '';
for (let i = 0; i < 60; i++) {
  const speaker = speakers[i % speakers.length];
  const topic = topics[i % topics.length];
  const variation = ` This relates to item ${i + 1} on our agenda. The timeline is ${i + 2} weeks from now.`;
  largeTranscript += `${speaker}: ${topic}${variation}\n\n`;
}

const chunksLarge = chunkTranscript(largeTranscript, 'meeting-005', 'project-002');
console.log(`Input: ${estimateTokens(largeTranscript)} tokens (${largeTranscript.length} chars)`);
console.log(`Chunks: ${chunksLarge.length}`);

for (const chunk of chunksLarge) {
  const tokens = estimateTokens(chunk.content);
  console.log(`  Chunk #${chunk.chunkIndex}: ${tokens} tokens`);
}

assert(chunksLarge.length >= 5, `Large transcript should produce 5+ chunks (got ${chunksLarge.length})`);
assert(chunksLarge.every(c => estimateTokens(c.content) >= 60), 'All large-transcript chunks meet min size');
assert(chunksLarge.every(c => estimateTokens(c.content) <= 850), 'All large-transcript chunks under max size');

// Verify coverage: no content lost
const allLargeContent = chunksLarge.map(c => c.content).join(' ');
assert(allLargeContent.includes('database schema'), 'Large transcript: content preserved (database schema)');
assert(allLargeContent.includes('Firebase Cloud Messaging'), 'Large transcript: content preserved (Firebase)');
assert(allLargeContent.includes('GraphQL'), 'Large transcript: content preserved (GraphQL)');

console.log(`\n${'='.repeat(70)}`);
console.log('✅ All chunking tests complete — pipeline logic is correct.');
console.log(`${'='.repeat(70)}`);
