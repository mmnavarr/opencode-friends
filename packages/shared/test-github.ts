/**
 * Test script for GitHub authentication and API modules
 * Run with: bun test-github.ts
 */

import {
  getGhToken,
  getAuthenticatedUser,
  getFollowers,
  getFollowing,
  getMutualFollows,
} from "./src/index";

async function main() {
  console.log("=== GitHub Auth Module Test ===\n");

  // Test 1: Read gh token
  console.log("Test 1: Reading GitHub CLI token...");
  const tokenResult = getGhToken();
  if (tokenResult.error) {
    console.error("❌ Error:", tokenResult.error);
    return;
  }
  console.log("✅ Token read successfully");
  const token = tokenResult.token;
  console.log(`   Token starts with: ${token.substring(0, 10)}...`);

  // Test 2: Get authenticated user
  console.log("\nTest 2: Fetching authenticated user...");
  const userResult = await getAuthenticatedUser(token);
  if (userResult.error) {
    console.error("❌ Error:", userResult.error);
    return;
  }
  console.log("✅ Authenticated user fetched");
  console.log(`   Login: ${userResult.data?.login}`);
  console.log(`   Name: ${userResult.data?.name}`);
  console.log(`   Avatar: ${userResult.data?.avatar_url}`);

  // Test 3: Get followers
  console.log("\nTest 3: Fetching followers...");
  const followersResult = await getFollowers(token);
  if (followersResult.error) {
    console.error("❌ Error:", followersResult.error);
    return;
  }
  console.log("✅ Followers fetched");
  console.log(`   Count: ${followersResult.data?.length || 0}`);
  if (followersResult.data && followersResult.data.length > 0) {
    console.log(`   First follower: ${followersResult.data[0].login}`);
  }

  // Test 4: Get following
  console.log("\nTest 4: Fetching following...");
  const followingResult = await getFollowing(token);
  if (followingResult.error) {
    console.error("❌ Error:", followingResult.error);
    return;
  }
  console.log("✅ Following fetched");
  console.log(`   Count: ${followingResult.data?.length || 0}`);
  if (followingResult.data && followingResult.data.length > 0) {
    console.log(`   First following: ${followingResult.data[0].login}`);
  }

  // Test 5: Get mutual follows
  console.log("\nTest 5: Computing mutual follows...");
  const mutualResult = await getMutualFollows(token);
  if (mutualResult.error) {
    console.error("❌ Error:", mutualResult.error);
    return;
  }
  console.log("✅ Mutual follows computed");
  console.log(`   Count: ${mutualResult.data?.length || 0}`);
  if (mutualResult.data && mutualResult.data.length > 0) {
    console.log(`   First mutual: ${mutualResult.data[0].username}`);
  }

  // Test 6: Error handling - invalid token
  console.log("\nTest 6: Testing error handling with invalid token...");
  const invalidResult = await getAuthenticatedUser("gho_invalid_token");
  if (invalidResult.error) {
    console.log("✅ Error handling works");
    console.log(`   Error: ${invalidResult.error}`);
  } else {
    console.error("❌ Should have returned error for invalid token");
  }

  console.log("\n=== All tests completed ===");
}

main().catch(console.error);
