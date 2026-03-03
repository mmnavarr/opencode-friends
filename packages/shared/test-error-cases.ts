/**
 * Test error handling and edge cases
 * Run with: bun test-error-cases.ts
 */

import {
  getGhToken,
  getAuthenticatedUser,
  getFollowers,
  getFollowing,
} from "./src/index";

async function testErrorCases() {
  console.log("=== Error Handling Tests ===\n");

  // Test 1: Invalid token format
  console.log("Test 1: Invalid token (wrong format)");
  const result1 = await getAuthenticatedUser("invalid_token");
  if (result1.error) {
    console.log("✅ Correctly returned error");
    console.log(`   Error: ${result1.error}`);
  } else {
    console.error("❌ Should have returned error");
  }

  // Test 2: Empty token
  console.log("\nTest 2: Empty token");
  const result2 = await getAuthenticatedUser("");
  if (result2.error) {
    console.log("✅ Correctly returned error");
    console.log(`   Error: ${result2.error}`);
  } else {
    console.error("❌ Should have returned error");
  }

  // Test 3: Rate limiting check (if we can trigger it)
  console.log("\nTest 3: Rate limit handling");
  const tokenResult = getGhToken();
  if (!tokenResult.error) {
    const token = tokenResult.token;
    // Make multiple rapid requests to test rate limit handling
    console.log("   Making rapid requests to test rate limit handling...");
    const promises = [];
    for (let i = 0; i < 3; i++) {
      promises.push(getFollowers(token));
    }
    const results = await Promise.all(promises);
    const hasError = results.some((r) => r.error);
    if (hasError) {
      console.log("✅ Rate limit error detected");
      const errorResult = results.find((r) => r.error);
      console.log(`   Error: ${errorResult?.error}`);
    } else {
      console.log("✅ No rate limit hit (requests succeeded)");
    }
  }

  // Test 4: Verify token reading with valid gh CLI
  console.log("\nTest 4: Token reading from gh CLI");
  const tokenRes = getGhToken();
  if (tokenRes.error) {
    console.error("❌ Failed to read token:", tokenRes.error);
  } else {
    console.log("✅ Token read successfully");
    console.log(`   Token format: ${tokenRes.token.substring(0, 10)}...`);
    console.log(`   Token length: ${tokenRes.token.length}`);
    console.log(`   Starts with 'gho_': ${tokenRes.token.startsWith("gho_")}`);
  }

  console.log("\n=== Error Handling Tests Complete ===");
}

testErrorCases().catch(console.error);
