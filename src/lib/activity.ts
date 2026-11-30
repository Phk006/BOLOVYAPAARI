import type { PoolClient } from "pg";

export async function logActivity(client: PoolClient, userId: string, entityType: string, entityId: string | null, message: string) {
  await client.query(
    "INSERT INTO activity_logs (user_id, entity_type, entity_id, message) VALUES ($1, $2, $3, $4)",
    [userId, entityType, entityId, message],
  );
}
