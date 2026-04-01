import moment from "moment";

import { Sql } from "./sqlite3";
import { IPC } from '../common/constants';
import { Playstation } from "../src/types";

import { calculateHourlyPriceSync } from '../src/functions/price';

import { BrowserWindow, ipcMain } from "electron";

const storage = require('electron-json-storage');

function ensurePricingMatrix(data: Record<string, unknown>) {
  if (!data?.prices || typeof data.prices !== 'object') {
    data.prices = {
      PS3: { single: 15, dual: 15 },
      PS4: { single: 20, dual: 25 },
      PS5: { single: 25, dual: 30 },
    };
    return data;
  }
  const prices = data.prices as Record<string, Record<string, number>>;
  for (const t of ['PS3', 'PS4', 'PS5']) {
    const p = prices[t];
    if (!p) continue;
    if (typeof (p as { price?: number }).price === 'number') {
      const v = (p as { price: number }).price;
      prices[t] = { single: v, dual: v };
    } else if (p.single != null && p.dual == null) {
      prices[t] = { single: p.single, dual: p.single };
    } else if (p.dual != null && p.single == null) {
      prices[t] = { single: p.dual, dual: p.dual };
    }
  }
  return data;
}

export class Ipc{
	constructor(
		public win: BrowserWindow,
		public sql: Sql,
	){
			async function getNextAutoIncrementedID(tableName: string): Promise<number> {
				return new Promise<number>((resolve, reject) => {
				const query = `SELECT MAX(PlayStationID) as maxID FROM ${tableName}`;
				sql.database.get(query, (err: any, row: { maxID: number }) => {
					if (err) {
					reject(err);
					} else {
					resolve(row ? row.maxID + 1 : 1);
					}
				});
				});
			}		  

			ipcMain.handle(IPC.Delete, async (_, args) => {
				try{
					const { PlayStationName } = args;
					
					// First, get the PlayStationID to clean up related records
					const psRow = await sql.getAsync<{ PlayStationID: number }>(
						'SELECT PlayStationID FROM PlayStations WHERE PlayStationName = ?',
						[PlayStationName]
					);
					
					if (psRow) {
						const { PlayStationID } = psRow;
						
						// Clean up any sessions and billing records associated with this device
						await sql.runSql('DELETE FROM Billing WHERE SessionID IN (SELECT SessionID FROM Sessions WHERE PlayStationID = ?)', [PlayStationID]);
						await sql.runSql('DELETE FROM Sessions WHERE PlayStationID = ?', [PlayStationID]);
					}
					
					// Delete the device (regardless of IsAvailable status)
					await sql.runSql('DELETE FROM PlayStations WHERE PlayStationName = ?', [PlayStationName]);
					return {
						code: 1,
						msg: 'Device deleted successfully',
					  }
				  } catch (e) {
					return {
					  code: 0,
					  msg: e,
					}
				}
			  })

			  ipcMain.handle(IPC.Reset, async (_) => {
				try {
					await sql.runQuery('DELETE FROM invoice_items');
					await sql.runQuery('DELETE FROM invoices');
					await sql.runQuery('DELETE FROM debts');
					await sql.runQuery('DELETE FROM products');
					await sql.delete('Billing', '');
					await sql.delete('Sessions', '');
					await sql.delete('PlayStations', '');
					return {
						code: 1,
					};
				} catch (e) {
					return {
					  code: 0,
					  msg: e,
					};
				}
			  })

			  ipcMain.handle(IPC.getPass, async() => {
				try {
					const res = await storage.getSync('myData');
					const password = res.credentials.password;
					const username = res.credentials.userName;
					return {
						code:1,
						password,
						username,
					}
				}
				 catch (e) {
					return {
					  code: 0,
					  msg: e,
					}
				}
			  })

			  ipcMain.handle(IPC.UpdatePrice, async (_, args) => {
				try{
					const { PlayStationType, NewPrice} = args;

					storage.get('myData', function(error: any, data: { prices: Record<string, { price?: number; single?: number; dual?: number }> }) {
						if (error) throw error;

					const cur = data.prices[PlayStationType];
					if (cur && 'single' in cur) {
					  data.prices[PlayStationType] = { single: NewPrice, dual: NewPrice };
					} else {
					  data.prices[PlayStationType] = { price: NewPrice } as { price: number };
					  ensurePricingMatrix(data as Record<string, unknown>);
					}
					storage.set('myData', data, function(error: any) {
						if (error) throw error;
						console.log('Price updated successfully');
					  });
					});

					const res = await sql.update('PlayStations', `SET HourlyPrice = ${NewPrice} WHERE PlayStationType = '${PlayStationType}'`);
					return {
						code: 1,
						msg: res,
					  }
				  } catch (e) {
					console.error('Error updating price:', e);
					return {
					  code: 0,
					  msg: e,
					}
				}
			  })

			  ipcMain.handle(IPC.UpdataPassword, async (_, args) => {
				try{
					const { newPassword, newUsername } = args;

					storage.get('myData', function(error: any, data: { credentials: { password: string; userName: string }; }) {
						if (error) throw error;
					
						data.credentials.password = newPassword;
						if (newUsername) {
							data.credentials.userName = newUsername;
						}
					
						storage.set('myData', data, function(error: any) {
						if (error) throw error;
						console.log('Password updated successfully');
						});
					});
					
					return {
						code: 1,
					}
			  	} catch (e) {
					console.error('Error updating password:', e);
				  return {
					code: 0,
					msg: e,
				  }
			  	}
			  })


			  ipcMain.handle(IPC.getSession, async (_, args) => {
			try {
			  const { PlayStationID } = args;
			  const session = await sql.selectOne('Sessions', `WHERE PlayStationID = ${PlayStationID} AND SessionStatus = 'active'`) as {
				SessionID: number;
				StartTime: string;
				PlayersNumber: number;
			  } | null;

			  if (!session) {
				return {
				  code: 0,
				  msg: 'لا توجد جلسة نشطة لهذا الجهاز',
				};
			  }

			  const now = moment().format('YYYY-MM-DD HH:mm:ss');

			  // Calculate total cost from all segments (closed + current open segment)
			  let totalCost = 0;
			  let totalDurationMinutes = 0;

			  // 1. Get all closed segments with their costs
			  const closedSegments = await sql.allAsync<{ SegmentCost: number; StartTime: string; EndTime: string }>(
				'SELECT SegmentCost, StartTime, EndTime FROM SessionSegments WHERE SessionID = ? AND EndTime IS NOT NULL',
				[session.SessionID]
			  );

			  for (const segment of closedSegments) {
				totalCost += parseFloat(String(segment.SegmentCost)) || 0;
				const segStart = moment(segment.StartTime);
				const segEnd = moment(segment.EndTime);
				totalDurationMinutes += moment.duration(segEnd.diff(segStart)).asMinutes();
			  }

			  // 2. Calculate cost for current open segment
			  const openSegment = await sql.getAsync(
				'SELECT StartTime, HourlyRate FROM SessionSegments WHERE SessionID = ? AND EndTime IS NULL',
				[session.SessionID]
			  ) as { StartTime: string; HourlyRate: number } | null;

			  if (openSegment) {
				const segStart = moment(openSegment.StartTime);
				const segEnd = moment(now);
				const segDurationMinutes = Math.max(0, moment.duration(segEnd.diff(segStart)).asMinutes());
				const segCost = parseFloat((openSegment.HourlyRate * (segDurationMinutes / 60)).toFixed(2));

				totalCost += segCost;
				totalDurationMinutes += segDurationMinutes;
			  }

			  const totalAmount = totalCost.toFixed(2);
			  const hours = Math.floor(totalDurationMinutes / 60);
			  const minutes = Math.floor(totalDurationMinutes % 60);
			  const formattedDuration = `${hours} ساعة و ${minutes} دقيقة`;

			  return {
				code: 1,
				msg: {
				  totalAmount,
				  formattedDuration,
				},
			  };
			} catch (e) {
			  return {
				code: 0,
				msg: e,
			  };
			}
		  });
			  
			ipcMain.handle(IPC.createPlaystation, async (_, args) => {
				try {
				  const { PlayStationType } = args;
				  
				  // Get pricing data from storage for synchronous calculation
				  const storedData = storage.getSync('myData') as { prices?: Record<string, { single?: number; dual?: number; price?: number }> } | undefined;
				  const HourlyPrice = calculateHourlyPriceSync(storedData, PlayStationType, 1);

				  const PlayStationName = `${PlayStationType}-R${await getNextAutoIncrementedID('PlayStations')}`;

				  const id = await sql.insertReturningId('PlayStations', {
					PlayStationType,
					PlayStationName,
					IsAvailable: 1,
					HourlyPrice,
					DeviceStatus: 'available',
				  });
				  const row = await sql.getAsync(`SELECT * FROM PlayStations WHERE PlayStationID = ?`, [id]);
				  return {
					code: 1,
					msg: row,
				  };
				} catch (e) {
				  return {
					code: 0,
					msg: e,
				  };
				}
			  });

			  ipcMain.handle(IPC.getAllPlaystations, async () => {
				try {
					const res = await sql.selectAll('PlayStations', '');
					return res as Playstation[];
				} catch (e) {
					return {
						code: 0,
						msg: e,
					};
				}
			  });

			  // FIXED: Reserve handler now saves EndTime for limited sessions
			  ipcMain.handle(IPC.Reserve, async (_, args) => {
				try {
				  const { PlayStationID, PlayersNumber, StartTime, EndTime } = args;

				  const active = await sql.selectOne(
					'Sessions',
					`WHERE PlayStationID = ${PlayStationID} AND SessionStatus = 'active'`
				  );
				  if (active) {
					return { code: 0, msg: 'يوجد جلسة نشطة بالفعل على هذا الجهاز' };
				  }

				  const psRow = await sql.selectOne('PlayStations', `WHERE PlayStationID = ${PlayStationID}`) as {
					DeviceStatus?: string;
					PlayStationType: string;
				  } | null;
				  if (psRow?.DeviceStatus === 'maintenance') {
					return { code: 0, msg: 'الجهاز في الصيانة' };
				  }

				  const mode = PlayersNumber >= 4 ? 4 : PlayersNumber >= 2 ? 2 : 1;

				  const startTime = StartTime
					? moment(StartTime).format('YYYY-MM-DD HH:mm:ss')
					: moment().format('YYYY-MM-DD HH:mm:ss');

				  // Format end time if provided (for limited sessions)
				  const endTimeValue = EndTime
					? moment(EndTime).format('YYYY-MM-DD HH:mm:ss')
					: null;

				  await sql.update(
					'PlayStations',
					`SET IsAvailable = 0, DeviceStatus = 'busy', TimerStartedAt = '${startTime}', TimerAccumulatedSec = 0, IsTimerPaused = 0, TimerPausedAt = NULL WHERE PlayStationID = ${PlayStationID}`
				  );

				  // Build session insert data
				  const sessionData: Record<string, unknown> = {
					StartTime: startTime,
					PlayStationID,
					PlayersNumber: mode,
					SessionStatus: 'active',
				  };

				  // Add EndTime only if provided (limited session)
				  if (endTimeValue) {
					sessionData.EndTime = endTimeValue;
				  }

				  const sessionRes = await sql.insert('Sessions', sessionData);

				  // Get the inserted session ID
				  const newSession = await sql.selectOne(
					'Sessions',
					`WHERE PlayStationID = ${PlayStationID} AND SessionStatus = 'active' ORDER BY StartTime DESC LIMIT 1`
				  ) as { SessionID: number } | null;

				  if (newSession) {
					// Get pricing data from storage for synchronous calculation
					const storedData = storage.getSync('myData') as any;
					// Calculate hourly rate for this mode
					const hourlyRate = calculateHourlyPriceSync(storedData, psRow!.PlayStationType, mode);

					// Create initial segment
					await sql.insertReturningId('SessionSegments', {
					  SessionID: newSession.SessionID,
					  StartTime: startTime,
					  EndTime: null,
					  PlayerMode: mode,
					  HourlyRate: hourlyRate,
					});
				  }

				  return {
					code: 1,
					msg: sessionRes,
				  };
				} catch (e) {
				  return {
					code: 0,
					msg: e,
				  };
				}
			  });

		  ipcMain.handle(IPC.End, async (_, args) => {
			try {
			  const { PlayStationID } = args;

			  // Validate PlayStationID
			  if (!PlayStationID || typeof PlayStationID !== 'number') {
				return {
				  code: 0,
				  msg: 'معرف الجهاز غير صالح',
				};
			  }

			  const session = await sql.selectOne('Sessions', `WHERE PlayStationID = ${PlayStationID} AND SessionStatus = 'active'`) as {
				SessionID: number;
				StartTime: string;
				PlayersNumber: number;
			  } | null;

			  if (!session) {
				return {
				  code: 0,
				  msg: 'لا توجد جلسة نشطة لهذا الجهاز',
				};
			  }

			  const endTime = moment().format('YYYY-MM-DD HH:mm:ss');

			  // Get device info with better error handling
			  const psRow = await sql.selectOne('PlayStations', `WHERE PlayStationID = ${PlayStationID}`) as {
				PlayStationType: string;
				PlayStationName?: string;
			  } | null;

			  if (!psRow) {
				return {
				  code: 0,
				  msg: 'لم يتم العثور على الجهاز',
				};
			  }

			  // Close any open segment
			  const openSegment = await sql.getAsync(
				'SELECT SegmentID, StartTime, PlayerMode, HourlyRate FROM SessionSegments WHERE SessionID = ? AND EndTime IS NULL ORDER BY StartTime DESC LIMIT 1',
				[session.SessionID]
			  ) as { SegmentID: number; StartTime: string; PlayerMode: number; HourlyRate: number } | null;

			  let totalCost = 0;

			  if (openSegment) {
				// Close this segment and calculate its cost
				const segmentStartTime = moment(openSegment.StartTime);
				const segmentEndTime = moment(endTime);
				const segmentDuration = moment.duration(segmentEndTime.diff(segmentStartTime));
				const segmentDurationMinutes = Math.max(0, segmentDuration.asMinutes());
				const segmentCost = parseFloat(
				  (openSegment.HourlyRate * (segmentDurationMinutes / 60)).toFixed(2)
				);

				await sql.runSql(
				  'UPDATE SessionSegments SET EndTime = ?, SegmentCost = ? WHERE SegmentID = ?',
				  [endTime, segmentCost, openSegment.SegmentID]
				);

				totalCost = segmentCost;
			  }

			  // Calculate total cost from all segments
			  const allSegments = await sql.allAsync<{ SegmentCost: number }>(
				'SELECT SegmentCost FROM SessionSegments WHERE SessionID = ? AND SegmentCost IS NOT NULL',
				[session.SessionID]
			  );

			  totalCost = 0;
			  let totalDurationMinutes = 0;
			  for (const segment of allSegments) {
				totalCost += parseFloat(String(segment.SegmentCost)) || 0;
			  }

			  // Calculate total duration from all segments
			  const allSegmentsWithDuration = await sql.allAsync<{ StartTime: string; EndTime: string }>(
				'SELECT StartTime, EndTime FROM SessionSegments WHERE SessionID = ? AND EndTime IS NOT NULL',
				[session.SessionID]
			  );

			  for (const seg of allSegmentsWithDuration) {
				const start = moment(seg.StartTime);
				const end = moment(seg.EndTime);
				const duration = moment.duration(end.diff(start));
				totalDurationMinutes += duration.asMinutes();
			  }

			  totalDurationMinutes = Math.max(0, totalDurationMinutes);
			  const totalAmount = totalCost.toFixed(2);

			  // Update session
			  await sql.update(
				'Sessions',
				`SET EndTime = '${endTime}', DurationMinutes = ${totalDurationMinutes}, SessionCost = ${totalAmount}, SessionStatus = 'ended' WHERE SessionID = ${session.SessionID}`
			  );

			  // Insert billing record
			  let billingRes;
			  try {
				billingRes = await sql.insert('Billing', { SessionID: session.SessionID, TotalAmount: totalAmount });
			  } catch (billingError) {
				console.error('Error inserting billing record:', billingError);
				// Continue even if billing insert fails - session is already ended
				billingRes = { SessionID: session.SessionID };
			  }

			  // Update device status
			  await sql.update(
				'PlayStations',
				`SET IsAvailable = 1, DeviceStatus = 'available', TimerStartedAt = NULL, TimerPausedAt = NULL, TimerAccumulatedSec = 0, IsTimerPaused = 0 WHERE PlayStationID = ${PlayStationID}`
			  );

			  // Notify frontend
			  try {
				if (win && win.webContents) {
				  win.webContents.send('session-ended', {
					PlayStationID,
					PlayStationName: psRow.PlayStationName ?? String(PlayStationID),
				  });
				}
			  } catch (sendError) {
				console.error('Error sending session-ended notification:', sendError);
			  }

			  return {
				code: 1,
				msg: billingRes,
			  };
			} catch (e) {
			  console.error('Error in IPC.End:', e);
			  return {
				code: 0,
				msg: e instanceof Error ? e.message : 'حدث خطأ غير متوقع',
			  };
			}
		  });

	  // NEW: Switch session player mode during active session
	  ipcMain.handle(IPC.switchSessionMode, async (_, args) => {
		try {
		  const { PlayStationID, NewPlayerMode } = args;

		  // Validate
		  if (!PlayStationID || typeof PlayStationID !== 'number') {
			return { code: 0, msg: 'معرف الجهاز غير صالح' };
		  }

		  // Properly normalize player mode: 1, 2, or 4 players
		  const newMode = NewPlayerMode >= 4 ? 4 : NewPlayerMode >= 2 ? 2 : 1;

		  // Get active session
		  const session = await sql.selectOne('Sessions', `WHERE PlayStationID = ${PlayStationID} AND SessionStatus = 'active'`) as {
			SessionID: number;
		  } | null;

		  if (!session) {
			return { code: 0, msg: 'لا توجد جلسة نشطة لهذا الجهاز' };
		  }

		  // Get device type for new rate
		  const psRow = await sql.selectOne('PlayStations', `WHERE PlayStationID = ${PlayStationID}`) as {
			PlayStationType: string;
		  } | null;

		  if (!psRow) {
			return { code: 0, msg: 'لم يتم العثور على الجهاز' };
		  }

		  const now = moment().format('YYYY-MM-DD HH:mm:ss');

		  // Close current open segment
		  const openSegment = await sql.getAsync(
			'SELECT SegmentID, StartTime, HourlyRate FROM SessionSegments WHERE SessionID = ? AND EndTime IS NULL',
			[session.SessionID]
		  ) as { SegmentID: number; StartTime: string; HourlyRate: number } | null;

		  if (openSegment) {
			// Calculate cost for this segment
			const segmentStart = moment(openSegment.StartTime);
			const segmentEnd = moment(now);
			const segmentDuration = moment.duration(segmentEnd.diff(segmentStart));
			const segmentDurationMinutes = Math.max(0, segmentDuration.asMinutes());
			const segmentCost = parseFloat(
			  (openSegment.HourlyRate * (segmentDurationMinutes / 60)).toFixed(2)
			);

			// Close this segment
			await sql.runSql(
			  'UPDATE SessionSegments SET EndTime = ?, SegmentCost = ? WHERE SegmentID = ?',
			  [now, segmentCost, openSegment.SegmentID]
			);
		  }

		  // Create new segment with new mode
		  const storedData = storage.getSync('myData') as { prices?: Record<string, { single?: number; dual?: number; price?: number }> } | undefined;
		  const newHourlyRate = calculateHourlyPriceSync(storedData, psRow.PlayStationType, newMode);
		  await sql.insertReturningId('SessionSegments', {
			SessionID: session.SessionID,
			StartTime: now,
			EndTime: null,
			PlayerMode: newMode,
			HourlyRate: newHourlyRate,
		  });

		  // Update session's PlayersNumber to reflect current mode
		  await sql.update(
			'Sessions',
			`SET PlayersNumber = ${newMode} WHERE SessionID = ${session.SessionID}`
		  );

		  return {
			code: 1,
			msg: { newMode, newRate: newHourlyRate },
		  };
		} catch (e) {
		  console.error('Error in IPC.switchSessionMode:', e);
		  return {
			code: 0,
			msg: e instanceof Error ? e.message : 'خطأ في تبديل النمط',
		  };
		}
	  });

			  ipcMain.handle(IPC.getPricingSettings, async () => {
				try {
				  const data = storage.getSync('myData') as Record<string, unknown>;
				  ensurePricingMatrix(data);
				  storage.set('myData', data, () => {});
				  return { code: 1, msg: (data.prices as Record<string, { single: number; dual: number }>) ?? {} };
				} catch (e) {
				  return { code: 0, msg: e };
				}
			  });

			  ipcMain.handle(IPC.setPricingSettings, async (_, args: { prices: Record<string, { single: number; dual: number }> }) => {
				try {
				  const data = storage.getSync('myData') as Record<string, unknown>;
				  data.prices = args.prices;
				  storage.set('myData', data, () => {});
				  for (const t of Object.keys(args.prices)) {
					const p = args.prices[t];
					if (p?.single != null) {
					  await sql.update('PlayStations', `SET HourlyPrice = ${p.single} WHERE PlayStationType = '${t}'`);
					}
				  }
				  return { code: 1 };
				} catch (e) {
				  return { code: 0, msg: e };
				}
			  });
	}
}
