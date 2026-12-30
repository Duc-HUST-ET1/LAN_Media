import { randomUUID } from 'node:crypto';
import { sqlNow, type Database } from '../core/database/Database.js';

export interface DeviceInput { id: string; userId: string; name: string; deviceType: string; browserInfo: string | null }
interface DeviceRow {
  id: string; name: string; device_type: string; browser_info: string | null; created_at: string;
  last_seen_at: string | null; last_active_at: string | null; session_id: string | null; session_created_at: string | null;
}

export class DeviceRepository {
  constructor(private readonly database: Database) {}
  async touchDevice(input: DeviceInput): Promise<string> {
    const existing=await this.database.query<{user_id:string}>('SELECT user_id FROM devices WHERE id=?',[input.id]);
    if(existing.length&&existing[0].user_id!==input.userId)input={...input,id:randomUUID()};
    await this.database.execute(`INSERT INTO devices (id,user_id,name,device_type,browser_info,last_seen_at,last_active_at)
      VALUES (?,?,?,?,?,${sqlNow},${sqlNow}) ON CONFLICT (id) DO UPDATE SET
      name=excluded.name, device_type=excluded.device_type, browser_info=excluded.browser_info,
      last_seen_at=excluded.last_seen_at, last_active_at=excluded.last_active_at, updated_at=${sqlNow}
      WHERE devices.user_id=excluded.user_id`,
    [input.id,input.userId,input.name,input.deviceType,input.browserInfo]);
    return input.id;
  }
  async list(userId: string): Promise<object[]> {
    return this.database.query<DeviceRow>(`SELECT d.id,d.name,d.device_type,d.browser_info,d.created_at,d.last_seen_at,d.last_active_at,
      s.id AS session_id,s.created_at AS session_created_at FROM devices d LEFT JOIN sessions s ON s.device_id=d.id AND s.user_id=d.user_id
      AND s.revoked_at IS NULL AND s.expires_at>${sqlNow} WHERE d.user_id=? ORDER BY COALESCE(d.last_active_at,d.created_at) DESC`,[userId])
      .then(rows=>rows.map(row=>({id:row.id,name:row.name,type:row.device_type,browserInfo:row.browser_info,createdAt:row.created_at,
        lastSeenAt:row.last_seen_at,lastActiveAt:row.last_active_at,sessionId:row.session_id,sessionCreatedAt:row.session_created_at})));
  }
  async rename(id: string,userId: string,name: string): Promise<boolean> {
    const result=await this.database.execute(`UPDATE devices SET name=?,updated_at=${sqlNow} WHERE id=? AND user_id=?`,[name,id,userId]);
    if(result.affectedRows>0)return true;
    return (await this.database.query<{id:string}>('SELECT id FROM devices WHERE id=? AND user_id=?',[id,userId])).length>0;
  }
}
