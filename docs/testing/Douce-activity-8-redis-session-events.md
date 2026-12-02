# Activity 8: Redis Session Events and Performance Testing

**Contributor:** Agasaro Keza Douce  
**Branch:** feature/Douce-activity-8-Redis-session-events  
**Project:** RP Cloud Labs Tool-Session Service

## 1. Objective

To verify Redis caching, active-session count updates, database consistency, and API response performance in the Tool-Session Service.

## 2. Redis Connection Verification

The API successfully connected to Redis.

Evidence from API logs:
- Redis connection established.
- API running on port 3000.
- Connected to PostgreSQL.

## 3. Active-Session Caching

Tested the endpoint:

`GET /colleges/RP%20Karongi%20College/active-sessions`

Results:
- First request retrieved the active-session count from PostgreSQL.
- Subsequent requests returned cached data from Redis.
- The response included `cached: true` when the cached value was available.
- The configured Redis cache expiration time was 30 seconds.

## 4. Redis Active-Session Increment Test

The original database state was:
- License capacity: 5
- Active sessions: 5
- Available licenses: 0

For testing, the license capacity was temporarily increased to 6.

A test session was created using:
- Student ID: 26RP00097
- College: RP Karongi College
- Tool: Redis Performance Test - Douce

POST `/sessions` returned HTTP 201 Created.

The response confirmed:
- Session ID: 7
- Used licenses: 6
- Available licenses: 0
- `redisActiveSessionCountUpdated: true`

The active-session endpoint then returned:

`{"college":"RP Karongi College","activeSessions":6,"cached":false}`

Direct Redis verification returned:

`6`

The API logs also confirmed:

`Redis active sessions for RP Karongi College: 6`

This verified that Redis correctly updated the active-session count from 5 to 6 after successful session creation.

## 5. Database Consistency and Cleanup

After testing:
- Temporary test session ID 7 was deleted.
- Original license capacity was restored to 5.
- The Redis active-session key was deleted to remove the temporary cached value.
- The API retrieved the count again from PostgreSQL.

Final API response:

`{"college":"RP Karongi College","activeSessions":5,"cached":false}`

This confirmed that the database and Redis returned to the original active-session count.

## 6. API Performance Testing

Ten consecutive requests were sent to the active-session endpoint.

Measured response times:

| Request | Response time |
|---|---:|
| 1 | 19.408 ms |
| 2 | 9.552 ms |
| 3 | 4.291 ms |
| 4 | 4.281 ms |
| 5 | 3.607 ms |
| 6 | 23.743 ms |
| 7 | 2.939 ms |
| 8 | 2.892 ms |
| 9 | 4.949 ms |
| 10 | 3.484 ms |

**Average response time: approximately 7.91 ms.**

These measurements represent the observed response times during this test run.

## 7. Conclusion

Redis caching and active-session counting were successfully verified.

The tests demonstrated that:
1. The API connects successfully to Redis.
2. Active-session counts can be cached and retrieved.
3. The cache uses a configured 30-second TTL.
4. Redis correctly increments the active-session count after successful session creation.
5. Database consistency is maintained after the test session is removed.
6. The average API response time across ten requests was approximately 7.91 ms.

The temporary test data was cleaned up, and the original license capacity and active-session count were restored.
