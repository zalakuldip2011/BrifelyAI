/**
 * Jest Test Setup
 * This file runs before all tests
 */

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-key-for-testing';
process.env.JWT_EXPIRES_IN = '1h';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test_db';
process.env.RECALL_API_KEY = 'test-recall-api-key';
process.env.RECALL_WEBHOOK_SECRET = 'test-webhook-secret';
process.env.RECALL_REGION = 'us-west-2';
process.env.OPENAI_API_KEY = 'test-openai-api-key';
process.env.GROQ_API_KEY = 'test-groq-api-key';
process.env.GOOGLE_CLIENT_ID = '123456789012-testgoogleclient.apps.googleusercontent.com';

// Global test timeout
jest.setTimeout(30000);

// Silence console logs during tests unless DEBUG is set
if (!process.env.DEBUG) {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'info').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
}

// Clean up after all tests
afterAll(async () => {
  // Allow pending promises to resolve
  await new Promise(resolve => setTimeout(resolve, 100));
});
