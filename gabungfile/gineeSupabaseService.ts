import { gineeSupabase as supabase } from './supabaseGineeClient';
import { supabase as mainSupabase } from './supabaseClient';
import { GineeOrder, isValidAwbFormat, extractOrderTrackingNo } from './gineeService';
import { isGineeSyncEnabled } from './gineeGlobalSyncService';

export const GINEE_ORDERS_TABLE = 'ginee_orders';
export const GINEE_CANCELLATIONS_TABLE = 'cancelled_orders';

/**
 * Helper aman untuk parsing tanggal ISO (mencegah RangeError: Invalid time value jika nilai dari Ginee '-')
 * Mendukung format ISO UTC, format lokal Indonesia (DD-MM-YYYY HH:mm), dan slash (DD/MM/YYYY HH:mm).
 */
export function safeIsoDate(val: any): string | null {
  if (!val || val === '-' || val === '0' || val === 'null' || val === 'undefined') return null;
  if (typeof val === 'string') {
    const s = val.trim();
    // Check DD-MM-YYYY or DD/MM/YYYY with optional time
    const dmyMatch = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
    if (dmyMatch) {
      const day = parseInt(dmyMatch[1], 10);
      const month = parseInt(dmyMatch[2], 10) - 1;
      const year = parseInt(dmyMatch[3], 10);
      const hour = dmyMatch[4] ? parseInt(dmyMatch[4], 10) : 0;
      const min = dmyMatch[5] ? parseInt(dmyMatch[5], 10) : 0;
      const sec = dmyMatch[6] ? parseInt(dmyMatch[6], 10) : 0;
      const dt = new Date(year, month, day, hour, min, sec);
      if (!isNaN(dt.getTime())) return dt.toISOString();
    }
  }
  try {
    const d = new Date(val);
    if (isNaN(d.getTime())) return null;
    return d.toISOString();
  } catch {
    return null;
  }
}

/**
 * Normalisasi status pesanan Ginee agar konsisten
 */
function normalizeOrderStatus(rawStatus: string): string {
  const st = String(rawStatus || '').toUpperCase().trim();

  // 1. Prioritaskan status aktif / pengiriman - TIDAK BOLEH dianggap batal
  if (st.includes('READY') || st === 'SIAP_DIKIRIM' || st === 'TO_SHIP' || st === 'WAIT_SELLER_SEND' || st === 'PROCESSED' || st === 'PACKED') {
    return 'READY_TO_SHIP';
  }
  if (st.includes('SHIP') || st === 'DIKIRIM' || st === 'SHIPPED') {
    return 'SHIPPED';
  }
  if (st.includes('DELIVER') || st === 'SELESAI' || st === 'COMPLETED') {
    return 'DELIVERED';
  }
  if (st.includes('PAID') || st === 'LUNAS') {
    return 'PAID';
  }
  if (st.includes('UNPAID') || st === 'BELUM_BAYAR') {
    return 'UNPAID';
  }

  // 2. Status pembatalan resmi
  if (st === 'CANCELLED' || st === 'CANCELED' || st.includes('BATAL') || st.includes('DIBATALKAN') || st.includes('BUYER_CANCEL')) {
    return 'CANCELLED';
  }

  return rawStatus || 'PENDING';
}

/**
 * Deteksi status pembatalan mendalam:
 * HANYA mengembalikan true jika pesanan benar-benar dibatalkan secara sah di Ginee/Marketplace.
 * Pesanan yang aktif, diproses, siap kirim, atau sudah dikirim TIDAK AKAN PERNAH dianggap batal.
 */
export function isOrderCancelled(order: GineeOrder | any): boolean {
  if (!order) return false;
  const rawStatus = String(order.orderStatus || order.status || '').toUpperCase().trim();

  // 0. KHUSUS: Pesanan dengan pengajuan pembatalan (misal "Siap Dikirim / Sedang Dibatalkan", "IN_CANCEL", "APPLY_CANCEL")
  // Jika staf admin belum ACC atau menolak pembatalan, pesanan TETAP SIAP DIKIRIM dan TIDAK BOLEH dianggap batal!
  if (
    rawStatus.includes('SIAP DIKIRIM') ||
    rawStatus.includes('SIAP_DIKIRIM') ||
    rawStatus.includes('SEDANG DIBATALKAN') ||
    rawStatus.includes('SEDANG_DIBATALKAN') ||
    rawStatus.includes('IN_CANCEL') ||
    rawStatus.includes('APPLY_CANCEL') ||
    rawStatus.includes('CANCEL_PENDING') ||
    rawStatus.includes('CANCEL_REQUEST')
  ) {
    return false;
  }

  // 1. GUARD KETAT: Jika status aktif / dalam proses kirim, MUTLAK BUKAN BATAL
  if (
    ['READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'PROCESSED', 'PAID', 'COMPLETED', 'FINISHED', 'SUCCESS', 'SIAP_DIKIRIM', 'DIKIRIM', 'SELESAI', 'UNPAID'].includes(rawStatus) ||
    rawStatus.includes('READY') ||
    rawStatus.includes('SHIP') ||
    rawStatus.includes('DELIVER') ||
    rawStatus.includes('PROCESS') ||
    rawStatus.includes('PACK') ||
    rawStatus.includes('SIAP') ||
    rawStatus.includes('KIRIM')
  ) {
    return false;
  }

  // 2. Deteksi status utama pembatalan resmi
  if (
    rawStatus === 'CANCELLED' ||
    rawStatus === 'CANCELED' ||
    rawStatus.includes('BATAL') ||
    rawStatus.includes('DIBATALKAN')
  ) {
    return true;
  }

  // 3. Fallback ke payload eksternal HANYA jika rawStatus kosong / belum terdefinisi
  const raw = order.rawPayload || order.payload || order;
  if (raw && !rawStatus) {
    const extStatus = String(raw.externalOrderStatus || raw.subOrderStatus || '').toUpperCase().trim();
    if (extStatus.includes('SEDANG') || extStatus.includes('IN_CANCEL') || extStatus.includes('APPLY')) {
      return false;
    }
    if (extStatus === 'CANCELLED' || extStatus === 'CANCELED' || extStatus.includes('BATAL') || extStatus.includes('DIBATALKAN')) {
      return true;
    }
  }

  return false;
}

/**
 * Menyimpan daftar pesanan Ginee ke Supabase (ginee_orders dan cancelled_orders).
 * Memiliki proteksi batching, auto-detection status batal, dan pengamanan nomor resi (AWB)
 * agar pesanan yang sudah dicetak dan memiliki AWB tetap tersinkronisasi 100% ke cancelled_orders.
 */
export async function saveGineeOrdersToSupabase(
  orders: GineeOrder[],
  onProgress?: (saved: number, total: number) => void
): Promise<{ success: boolean; count: number; error?: string }> {
  if (!supabase) {
    return { success: false, count: 0, error: 'Koneksi database Supabase belum diinisialisasi.' };
  }
  if (!orders || orders.length === 0) {
    return { success: true, count: 0 };
  }

  const BATCH_SIZE = 100;
  let totalSaved = 0;
  let gineeOrdersTableExists = true;

  try {
    for (let i = 0; i < orders.length; i += BATCH_SIZE) {
      const chunk = orders.slice(i, i + BATCH_SIZE);

      // 0. Pra-pengecekan: Ambil nomor resi kurir (AWB) yang sudah ada di database ginee_orders
      // Hal ini SANGAT KRUSIAL: pesanan yang sudah dicetak dan memiliki resi, jika dibatalkan oleh pembeli,
      // API Ginee OMS sering kali tidak mengembalikan trackingNo di payload batal.
      // Kita pertahankan AWB dari database agar resi cetak kurir TIDAK HILANG / TIDAK TERTUTUP NULL!
      const chunkOrderIds = chunk.map(o => (o.orderSn || '').trim().toUpperCase()).filter(Boolean);
      const chunkChannelSns = chunk.map(o => (o.channelOrderSn || '').trim().toUpperCase()).filter(Boolean);
      const existingTrackingMap = new Map<string, string>();
      const printedBatchAwbMap = new Map<string, Set<string>>();

      // Pra-pengecekan khusus pesanan CANCELLED di chunk ini terhadap tabel batch_items (Label telah dicetak)
      const cancelledLookupIds = Array.from(
        new Set(
          chunk
            .filter(o => isOrderCancelled(o))
            .flatMap(o => [
              (o.channelOrderSn || '').trim().toUpperCase(),
              (o.orderSn || '').trim().toUpperCase(),
            ])
            .filter(Boolean)
        )
      );

      if (cancelledLookupIds.length > 0) {
        try {
          for (let q = 0; q < cancelledLookupIds.length; q += 80) {
            const subIds = cancelledLookupIds.slice(q, q + 80);
            const { data: batchRows } = await mainSupabase
              .from('batch_items')
              .select('barcode, order_id')
              .in('order_id', subIds);

            if (Array.isArray(batchRows)) {
              batchRows.forEach((b: any) => {
                const oid = String(b.order_id || '').trim().toUpperCase();
                const awb = String(b.barcode || '').trim().toUpperCase();
                if (oid && awb && isValidAwbFormat(awb) && awb !== oid) {
                  if (!printedBatchAwbMap.has(oid)) printedBatchAwbMap.set(oid, new Set());
                  printedBatchAwbMap.get(oid)!.add(awb);
                }
              });
            }
          }
        } catch (batchErr) {
          console.warn('[Supabase Ginee] Warning lookup batch_items for cancelled orders:', batchErr);
        }
      }

      if (gineeOrdersTableExists && (chunkOrderIds.length > 0 || chunkChannelSns.length > 0)) {
        try {
          const uniqueIds = Array.from(new Set(chunkOrderIds));
          // Query per 100 ID
          for (let q = 0; q < uniqueIds.length; q += 80) {
            const subIds = uniqueIds.slice(q, q + 80);
            const { data: dbRows } = await supabase
              .from(GINEE_ORDERS_TABLE)
              .select('order_id, channel_order_sn, tracking_no')
              .in('order_id', subIds);

            if (Array.isArray(dbRows)) {
              dbRows.forEach((r: any) => {
                const trk = (r.tracking_no || '').trim().toUpperCase();
                if (trk && trk !== '-' && isValidAwbFormat(trk)) {
                  if (r.order_id && trk !== r.order_id.toUpperCase()) existingTrackingMap.set(r.order_id.toUpperCase(), trk);
                  if (r.channel_order_sn && trk !== r.channel_order_sn.toUpperCase()) existingTrackingMap.set(r.channel_order_sn.toUpperCase(), trk);
                }
              });
            }
          }
        } catch (err) {
          console.warn('[Supabase Ginee] Warning lookup existing trackings:', err);
        }
      }

      const orderRows: any[] = [];
      const cancelRows: any[] = [];
      const activeBarcodesToClean: string[] = [];

      for (const order of chunk) {
        if (!order || !order.orderSn) continue;

        const cleanChannelSn = (order.channelOrderSn || '').trim().toUpperCase();
        const cleanOrderSn = (order.orderSn || '').trim().toUpperCase();
        const printedBatchAwbs = new Set<string>();
        if (cleanChannelSn && printedBatchAwbMap.has(cleanChannelSn)) {
          printedBatchAwbMap.get(cleanChannelSn)!.forEach(a => printedBatchAwbs.add(a));
        }
        if (cleanOrderSn && printedBatchAwbMap.has(cleanOrderSn)) {
          printedBatchAwbMap.get(cleanOrderSn)!.forEach(a => printedBatchAwbs.add(a));
        }

        // 1. Tentukan nomor resi kurir (AWB): prioritaskan payload baru, lalu batch_items (label cetak), lalu fallback ke database lama
        let cleanTracking = (order.trackingNo && order.trackingNo !== '-' ? order.trackingNo : '').trim().toUpperCase();
        if ((!cleanTracking || !isValidAwbFormat(cleanTracking) || cleanTracking === cleanChannelSn || cleanTracking === cleanOrderSn) && printedBatchAwbs.size > 0) {
          cleanTracking = Array.from(printedBatchAwbs)[0];
        }
        if (!cleanTracking) {
          const fromDb = existingTrackingMap.get(cleanOrderSn) || (cleanChannelSn ? existingTrackingMap.get(cleanChannelSn) : null);
          if (fromDb && fromDb !== '-') {
            cleanTracking = fromDb;
          }
        }

        const isCancelled = isOrderCancelled(order);
        const normalizedSt = isCancelled ? 'CANCELLED' : normalizeOrderStatus(order.orderStatus);

        const safeCreatedTime = safeIsoDate(order.orderTime) || new Date().toISOString();
        const safePayTime = safeIsoDate(order.payTime);
        const safeShipByTime = safeIsoDate(order.shipByTime);

        // Siapkan baris pesanan untuk ginee_orders (Tracking number TIDAK BOLEH menjadi null jika sudah pernah ada resi)
        const orderRow: any = {
          order_id: cleanOrderSn,
          channel_order_sn: cleanChannelSn || null,
          ...(cleanTracking && cleanTracking !== '-' ? { tracking_no: cleanTracking } : {}),
          status: normalizedSt,
          channel: order.channel || null,
          shop_name: order.shopName || null,
          created_at_ginee: safeCreatedTime,
          payment_time: safePayTime,
          ship_by_date: safeShipByTime,
          courier: order.logisticsProvider || null,
          recipient_name: order.recipientName || null,
          recipient_phone: order.recipientPhone || null,
          recipient_address: order.recipientAddress || null,
          total_amount: Number(order.totalAmount || 0),
          currency: order.currency || 'IDR',
          buyer_note: order.note || null,
          outbound_no: order.outboundNo || null,
          warehouse_name: order.warehouseName || null,
          items: Array.isArray(order.items) ? order.items : [],
          raw_payload: (order as any).rawPayload || null,
          updated_at: new Date().toISOString(),
        };

        orderRows.push(orderRow);

        // 2. Jika status Batal, masukkan ke daftar cancelRows untuk cancelled_orders
        // ATURAN KETAT KALINDO:
        // A. HANYA ambil data cancel jika status label: "Label telah dicetak" (PRINTED / ada di batch_items print)
        // B. Waktu & tanggal diambil berdasarkan Waktu Pembatalan (cancelTime / cancelled_at), BUKAN Waktu Pembuatan
        // C. Barcode HANYA berupa nomor resi/AWB kurir, BUKAN id pesanan / no. pemesanan toko
        if (normalizedSt === 'CANCELLED') {
          const rawP = (order as any).rawPayload || {};
          const isExplicitlyPrinted = Boolean(
            order.labelPrinted === true ||
            (order as any).shippingLabelStatus === 'PRINTED' ||
            (order as any).printStatus === 'PRINTED' ||
            String(rawP.shippingLabelStatus || '').toUpperCase() === 'PRINTED' ||
            String(rawP.printStatus || '').toUpperCase() === 'PRINTED' ||
            String(rawP.shippingDocumentInfo?.shippingLabelStatus || '').toUpperCase() === 'PRINTED' ||
            String(rawP.shippingLabelPrintStatus || '').toUpperCase() === 'PRINTED' ||
            /PRINTED|DICETAK|TELAH DICETAK/i.test(String((order as any).shippingLabelStatus || rawP.shippingLabelStatus || ''))
          );
          const isLabelPrinted = printedBatchAwbs.size > 0 || isExplicitlyPrinted;

          // Saring ketat: HANYA proses jika status label: "label telah dicetak"!
          if (isLabelPrinted) {
            // Ekstrak WAKTU PEMBATALAN resmi dari Ginee (BUKAN waktu pembuatan!)
            const cancelTimeVal =
              order.cancelTime ||
              (order as any).cancelledTime ||
              (order as any).cancelAt ||
              (order as any).cancelledAt ||
              rawP.cancelTime ||
              rawP.cancelAt ||
              rawP.cancelledTime ||
              rawP.cancelledAt ||
              rawP.externalCancelAt ||
              rawP.externalCancelTime ||
              rawP.lastUpdateAt ||
              rawP.externalUpdateAt;

            const safeCancelTime = safeIsoDate(cancelTimeVal) || new Date().toISOString();

            const cancelReason =
              order.note ||
              rawP.cancelReason ||
              rawP.reason ||
              (order.shopName ? `Dibatalkan di Marketplace / Ginee OMS (${order.shopName})` : 'Dibatalkan di Marketplace / Ginee OMS');

            // Kumpulkan seluruh kandidat AWB/Resi kurir unik (MUTLAK: HANYA RESI, BUKAN ID PESANAN)
            const trackingCandidates = new Set<string>();
            const isTrackingAwb = (t: string) => {
              const clean = t.trim().toUpperCase();
              return (
                isValidAwbFormat(clean) &&
                clean !== cleanOrderSn &&
                clean !== cleanChannelSn
              );
            };

            printedBatchAwbs.forEach(awb => {
              if (isTrackingAwb(awb)) trackingCandidates.add(awb);
            });
            if (cleanTracking && isTrackingAwb(cleanTracking)) {
              trackingCandidates.add(cleanTracking);
            }
            if (Array.isArray(order.allTrackingNos)) {
              for (const t of order.allTrackingNos) {
                const cleanT = String(t || '').trim().toUpperCase();
                if (isTrackingAwb(cleanT)) {
                  trackingCandidates.add(cleanT);
                }
              }
            }

            // HANYA simpan jika memiliki nomor resi kurir (AWB) yang sah
            for (const awb of trackingCandidates) {
              cancelRows.push({
                barcode: awb,
                tracking_no: awb,
                order_sn: cleanOrderSn,
                channel_order_sn: cleanChannelSn || null,
                cancelled_at: safeCancelTime, // WAKTU PEMBATALAN GINEE
                cancelled_by: 'Ginee Sync Supabase',
                reason: cancelReason,
                shop_name: order.shopName || null,
                channel: order.channel || null,
                is_active: true,
              });
            }
          }
        } else {
          // 3. Pesanan AKTIF / SIAP KIRIM / SELESAI: Kumpulkan nomor resi untuk pembersihan otomatis dari cancelled_orders
          if (cleanTracking && cleanTracking !== '-' && !cleanTracking.startsWith('SO') && cleanTracking !== cleanOrderSn) {
            activeBarcodesToClean.push(cleanTracking);
          }
          if (Array.isArray(order.allTrackingNos)) {
            for (const t of order.allTrackingNos) {
              const cleanT = String(t || '').trim().toUpperCase();
              if (cleanT && cleanT !== '-') activeBarcodesToClean.push(cleanT);
            }
          }
        }
      }

      // 1. Simpan ke ginee_orders (jika tabel sudah dibuat di Supabase)
      if (gineeOrdersTableExists && orderRows.length > 0) {
        let { error: orderErr } = await supabase
          .from(GINEE_ORDERS_TABLE)
          .upsert(orderRows, { onConflict: 'order_id' });

        if (orderErr) {
          if (orderErr.code === 'PGRST205' || String(orderErr.message).includes('not find the table')) {
            gineeOrdersTableExists = false;
            console.warn('[Supabase Ginee] Catatan: Tabel ginee_orders belum dibuat di SQL Editor Supabase. Mengalihkan fokus ke cancelled_orders.');
          } else if (String(orderErr.message).includes("'items' column")) {
            // Fallback: Jika tabel ginee_orders ada namun kolom 'items' belum ditambahkan via ALTER TABLE
            console.warn('[Supabase Ginee] Kolom items belum ditambahkan di database. Menyimpan tanpa kolom items...');
            const strippedRows = orderRows.map(r => {
              const copy = { ...r };
              delete copy.items;
              return copy;
            });
            const { error: retryErr } = await supabase
              .from(GINEE_ORDERS_TABLE)
              .upsert(strippedRows, { onConflict: 'order_id' });
            if (retryErr) {
              console.warn('[Supabase Ginee] Warning upsert ginee_orders (fallback):', retryErr.message);
            }
          } else {
            console.warn('[Supabase Ginee] Warning upsert ginee_orders:', orderErr.message);
          }
        }
      }

      // 2. Simpan pembatalan ke cancelled_orders (PENTING untuk proteksi scan)
      if (cancelRows.length > 0) {
        // Dedup cancelRows by barcode
        const uniqueCancelMap = new Map<string, any>();
        cancelRows.forEach(cr => uniqueCancelMap.set(cr.barcode, cr));
        const uniqueCancels = Array.from(uniqueCancelMap.values());

        const { error: cancelErr } = await supabase
          .from(GINEE_CANCELLATIONS_TABLE)
          .upsert(uniqueCancels, { onConflict: 'barcode' });

        if (cancelErr) {
          if (cancelErr.code === 'PGRST205' || String(cancelErr.message).includes('not find the table')) {
            if (i === 0) {
              console.warn('[Supabase Ginee] Tabel cancelled_orders belum dibuat di Supabase (plltdvaxzxwsdtxlwnkf). Harap jalankan script supabase_ginee_schema.sql.');
            }
          } else {
            console.warn('[Supabase Ginee] Warning upsert cancelled_orders:', cancelErr.message);
          }
        }
      }

      // 3. Bersihkan nomor resi/pesanan aktif dari cancelled_orders jika sebelumnya sempat tercatat batal
      if (activeBarcodesToClean.length > 0) {
        try {
          const uniqueActives = Array.from(new Set(activeBarcodesToClean));
          for (let a = 0; a < uniqueActives.length; a += 100) {
            const subActives = uniqueActives.slice(a, a + 100);
            await supabase
              .from(GINEE_CANCELLATIONS_TABLE)
              .delete()
              .in('barcode', subActives);
          }
        } catch (cleanErr) {
          console.warn('[Supabase Ginee] Warning auto-clean active orders from cancelled_orders:', cleanErr);
        }
      }

      totalSaved += chunk.length;
      if (onProgress) {
        onProgress(totalSaved, orders.length);
      }
    }

    return { success: true, count: totalSaved };
  } catch (err: any) {
    console.error('[Supabase] Gagal menyimpan pesanan ke Supabase:', err);
    return { success: false, count: totalSaved, error: err.message || 'Error simpan Supabase' };
  }
}

/**
 * Mengambil daftar pesanan dari Supabase ginee_orders
 */
export async function getGineeOrdersFromSupabase(
  limitCount = 1000,
  orderStatus?: string
): Promise<GineeOrder[]> {
  if (!supabase) return [];
  try {
    let q = supabase
      .from(GINEE_ORDERS_TABLE)
      .select('*')
      .order('created_at_ginee', { ascending: false })
      .limit(limitCount);

    if (orderStatus && orderStatus !== 'ALL') {
      q = q.eq('status', orderStatus);
    }

    const { data, error } = await q;
    if (error) {
      console.warn('[Supabase] getGineeOrdersFromSupabase notice:', error.message);
      return [];
    }

    if (!data || !Array.isArray(data)) return [];

    return data.map((row: any) => {
      const resolvedTracking =
        row.tracking_no && row.tracking_no !== '-' && isValidAwbFormat(row.tracking_no)
          ? String(row.tracking_no).trim().toUpperCase()
          : extractOrderTrackingNo(row.raw_payload);
      return {
        orderSn: row.order_id,
        channelOrderSn: row.channel_order_sn || row.order_id,
        orderStatus: row.status,
        channel: row.channel || 'Marketplace',
        shopName: row.shop_name || 'Toko',
        paymentStatus: 'PAID',
        orderTime: row.created_at_ginee || row.created_at,
        payTime: row.payment_time || '',
        shipByTime: row.ship_by_date || '',
        trackingNo: resolvedTracking && resolvedTracking !== '-' ? resolvedTracking : '-',
        logisticsProvider: row.courier || '-',
        totalAmount: Number(row.total_amount || 0),
        currency: row.currency || 'IDR',
        items: Array.isArray(row.items) ? row.items : [],
        note: row.buyer_note || '',
        recipientName: row.recipient_name || '',
        recipientPhone: row.recipient_phone || '',
        recipientAddress: row.recipient_address || '',
        outboundNo: row.outbound_no || undefined,
        warehouseName: row.warehouse_name || undefined,
        rawPayload: row.raw_payload || undefined,
      };
    });
  } catch (err) {
    console.warn('[Supabase] getGineeOrdersFromSupabase error:', err);
    return [];
  }
}

/**
 * Mencari pesanan secara instan di Supabase berdasarkan Resi (trackingNo),
 * No. Pesanan Marketplace (channelOrderSn), atau No. Pesanan Ginee (orderSn).
 */
export async function findOrderInSupabase(queryStr: string): Promise<GineeOrder | null> {
  if (!supabase) return null;
  const clean = (queryStr || '').trim().toUpperCase();
  if (!clean) return null;
  const stripped = clean.replace(/[\s\-_/]/g, '');

  try {
    // 1. Coba cari di ginee_orders berdasarkan Resi (tracking_no), No. Pesanan Toko, Order ID Ginee, atau Outbound No
    const orderFilters = [
      `tracking_no.eq.${clean}`,
      `channel_order_sn.eq.${clean}`,
      `order_id.eq.${clean}`,
      `outbound_no.eq.${clean}`,
    ];
    if (clean.toLowerCase() !== clean) {
      orderFilters.push(
        `tracking_no.eq.${clean.toLowerCase()}`,
        `channel_order_sn.eq.${clean.toLowerCase()}`
      );
    }
    if (stripped && stripped !== clean && stripped.length >= 6) {
      orderFilters.push(
        `tracking_no.eq.${stripped}`,
        `channel_order_sn.eq.${stripped}`,
        `order_id.eq.${stripped}`
      );
    }

    const { data: dOrder, error: errOrder } = await supabase
      .from(GINEE_ORDERS_TABLE)
      .select('*')
      .or(orderFilters.join(','))
      .limit(1)
      .maybeSingle();

    if (!errOrder && dOrder) {
      const finalTracking = dOrder.tracking_no && dOrder.tracking_no !== '-' ? dOrder.tracking_no : clean;
      return {
        orderSn: dOrder.order_id,
        channelOrderSn: dOrder.channel_order_sn || dOrder.order_id,
        orderStatus: dOrder.status,
        channel: dOrder.channel || 'Marketplace',
        shopName: dOrder.shop_name || 'Toko',
        paymentStatus: 'PAID',
        orderTime: dOrder.created_at_ginee || dOrder.created_at,
        payTime: dOrder.payment_time || '',
        shipByTime: dOrder.ship_by_date || '',
        trackingNo: finalTracking,
        logisticsProvider: dOrder.courier || '-',
        totalAmount: Number(dOrder.total_amount || 0),
        currency: dOrder.currency || 'IDR',
        items: Array.isArray(dOrder.items) ? dOrder.items : [],
        note: dOrder.buyer_note || '',
        recipientName: dOrder.recipient_name || '',
        recipientPhone: dOrder.recipient_phone || '',
        recipientAddress: dOrder.recipient_address || '',
        outboundNo: dOrder.outbound_no || undefined,
        warehouseName: dOrder.warehouse_name || undefined,
        rawPayload: dOrder.raw_payload || undefined,
        allTrackingNos: Array.from(new Set([finalTracking, clean, dOrder.tracking_no].filter(Boolean))),
      };
    }

    // 2. Jika tidak ada di ginee_orders, cek apakah ini barcode di cancelled_orders
    const cancelFilters = [
      `barcode.eq.${clean}`,
      `tracking_no.eq.${clean}`,
      `channel_order_sn.eq.${clean}`,
      `order_sn.eq.${clean}`,
    ];
    if (stripped && stripped !== clean && stripped.length >= 6) {
      cancelFilters.push(
        `barcode.eq.${stripped}`,
        `tracking_no.eq.${stripped}`,
        `channel_order_sn.eq.${stripped}`,
        `order_sn.eq.${stripped}`
      );
    }

    const { data: dCancel } = await supabase
      .from(GINEE_CANCELLATIONS_TABLE)
      .select('*')
      .or(cancelFilters.join(','))
      .eq('is_active', true)
      .limit(1)
      .maybeSingle();

    if (dCancel) {
      const cancelTracking = dCancel.tracking_no && dCancel.tracking_no !== '-' ? dCancel.tracking_no : clean;
      return {
        orderSn: dCancel.order_sn || dCancel.barcode,
        channelOrderSn: dCancel.channel_order_sn || dCancel.barcode,
        orderStatus: 'CANCELLED',
        channel: dCancel.channel || 'Marketplace',
        shopName: dCancel.shop_name || 'Toko',
        paymentStatus: 'CANCELLED',
        orderTime: dCancel.cancelled_at || new Date().toISOString(),
        payTime: '',
        shipByTime: '',
        trackingNo: cancelTracking,
        logisticsProvider: '-',
        totalAmount: 0,
        currency: 'IDR',
        items: [],
        note: dCancel.reason || 'Dibatalkan di Marketplace / Ginee OMS',
        recipientName: '',
        recipientPhone: '',
        recipientAddress: '',
        allTrackingNos: Array.from(new Set([cancelTracking, clean, dCancel.barcode].filter(Boolean))),
      };
    }

    return null;
  } catch (err) {
    console.warn('[Supabase] findOrderInSupabase error:', err);
    return null;
  }
}

/**
 * Mendengarkan data pembatalan pesanan di Supabase secara REAL-TIME via WebSocket
 * (Diterima dalam hitungan milidetik saat pembatalan terjadi dari Ginee Webhook atau Sync)
 */
export function subscribeCancelledOrdersRealtime(
  callback: (cancelled: { barcode: string; orderSn?: string; reason?: string }[]) => void
): (() => void) | null {
  if (!supabase) return null;

  try {
    const listMap = new Map<string, { barcode: string; orderSn?: string; reason?: string }>();

    const emitMerged = () => {
      callback(Array.from(listMap.values()));
    };

    // 1. Ambil data awal dari cancelled_orders (hanya yang aktif)
    supabase
      .from(GINEE_CANCELLATIONS_TABLE)
      .select('*')
      .eq('is_active', true)
      .limit(5000)
      .then(({ data, error }) => {
        if (!error && data && Array.isArray(data)) {
          data.forEach((row: any) => {
            const reason = row.reason || 'Dibatalkan di Marketplace / Ginee OMS';
            const orderSn = row.channel_order_sn || row.order_sn || row.barcode;
            const ids = [row.barcode, row.tracking_no, row.order_sn, row.channel_order_sn].filter(Boolean);
            ids.forEach((id: string) => {
              const cleanId = String(id).trim().toUpperCase();
              if (cleanId) {
                listMap.set(cleanId, { barcode: cleanId, orderSn, reason });
              }
            });
          });
          emitMerged();
        }
      });

    // 2. Hubungkan ke WebSocket Realtime Supabase
    const channelName = `realtime-cancels-${Date.now()}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: GINEE_CANCELLATIONS_TABLE },
        (payload: any) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const row = payload.new;
            if (row && row.is_active !== false) {
              const reason = row.reason || 'Dibatalkan di Marketplace / Ginee OMS';
              const orderSn = row.channel_order_sn || row.order_sn || row.barcode;
              const ids = [row.barcode, row.tracking_no, row.order_sn, row.channel_order_sn].filter(Boolean);
              ids.forEach((id: string) => {
                const cleanId = String(id).trim().toUpperCase();
                if (cleanId) {
                  listMap.set(cleanId, { barcode: cleanId, orderSn, reason });
                }
              });
              emitMerged();
            }
          } else if (payload.eventType === 'DELETE') {
            const oldRow = payload.old;
            if (oldRow) {
              const ids = [oldRow.barcode, oldRow.tracking_no, oldRow.order_sn, oldRow.channel_order_sn].filter(Boolean);
              ids.forEach((id: string) => {
                const cleanId = String(id).trim().toUpperCase();
                if (cleanId) listMap.delete(cleanId);
              });
              emitMerged();
            }
          }
        }
      )
      .subscribe();

    // Kembalikan fungsi unsubscribe
    return () => {
      try {
        supabase.removeChannel(channel);
      } catch (e) {
        console.warn('[Supabase] removeChannel error:', e);
      }
    };
  } catch (err) {
    console.warn('[Supabase] subscribeCancelledOrdersRealtime error:', err);
    return null;
  }
}

/**
 * Catatan Arsitektur:
 * Tabel scanned_items di Supabase Utama didedikasikan murni untuk alur dan logika divisi operasional lain (Picker, Checker, Leader, Eliminasi).
 * Modul Ginee (Pesanan 90 Hari dan Scan & Kirim) TIDAK MENULIS atau MENGUBAH tabel scanned_items sama sekali
 * agar tidak mengganggu integritas data divisi lain.
 * Riwayat scan Ginee dikelola secara cepat dan mandiri di IndexedDB lokal browser (dan Firestore jika aktif).
 */
export async function saveScannedRecordToSupabase(_record: any): Promise<boolean> {
  // Disengaja NO-OP: Jangan insert ke scanned_items (milik divisi lain)
  return true;
}

export async function deleteScannedRecordFromSupabase(_identifier: string): Promise<boolean> {
  // Disengaja NO-OP: Jangan delete dari scanned_items
  return true;
}

export async function clearAllScannedRecordsFromSupabase(): Promise<boolean> {
  // Disengaja NO-OP: Jangan delete dari scanned_items
  return true;
}

/**
 * Menghapus data expired:
 * - ginee_orders: Retensi 3 hari kalender (H-3 ke bawah dihapus)
 * - cancelled_orders: Retensi 7 hari kalender (H-7 ke bawah dihapus)
 * Dilakukan otomatis di VPS melalui cron job setiap jam 00:00 WIB,
 * dan fungsi ini berfungsi sebagai pemicu cadangan dari web client.
 */
export async function purgeExpiredGineeDataFromSupabase(
  ordersRetentionDays = 3,
  cancellationsRetentionDays = 7
): Promise<{ success: boolean; deletedCount?: number }> {
  if (!supabase) return { success: false, deletedCount: 0 };
  try {
    const cutoffOrders = new Date(Date.now() - (ordersRetentionDays - 1) * 86400000).toISOString().split('T')[0];
    const cutoffCancels = new Date(Date.now() - (cancellationsRetentionDays - 1) * 86400000).toISOString().split('T')[0];
    console.log(`[Supabase Ginee] Purge cutoff: ginee_orders < ${cutoffOrders}, cancelled_orders < ${cutoffCancels}`);

    // Hapus dari cancelled_orders
    const { error: cancelDelErr } = await supabase
      .from(GINEE_CANCELLATIONS_TABLE)
      .delete()
      .lt('cancelled_at', `${cutoffCancels}T00:00:00.000Z`);

    if (cancelDelErr) {
      console.warn('[Supabase Ginee] Purge cancelled_orders warning:', cancelDelErr.message);
    }

    // Hapus dari ginee_orders
    try {
      await supabase
        .from(GINEE_ORDERS_TABLE)
        .delete()
        .lt('created_at_ginee', `${cutoffOrders}T00:00:00.000Z`);
    } catch {}

    return { success: true };
  } catch (err: any) {
    console.warn('[Supabase Ginee] purgeExpiredGineeData error:', err);
    return { success: false };
  }
}

/**
 * Rekonsiliasi Otomatis: Memeriksa cancelled_orders yang belum memiliki nomor resi (tracking_no = null),
 * lalu mencocokkannya dengan ginee_orders yang memiliki AWB.
 * Jika ditemukan kecocokan:
 * 1. Update data pembatalan yang ada dengan tracking_no.
 * 2. Tambahkan baris baru ke cancelled_orders dengan barcode = tracking_no (AWB Kurir).
 * Hal ini memastikan pesanan yang sudah dicetak dan ada resi kurir langsung terproteksi 100%.
 */
export async function reconcileCancelledOrdersWithTrackings(): Promise<{ success: boolean; repairedCount: number }> {
  if (!supabase) return { success: false, repairedCount: 0 };

  try {
    // 1. Ambil baris cancelled_orders yang tracking_no-nya null
    const { data: nullCancels, error: fetchErr } = await supabase
      .from(GINEE_CANCELLATIONS_TABLE)
      .select('id, barcode, order_sn, channel_order_sn, shop_name, channel, reason, cancelled_at')
      .is('tracking_no', null)
      .limit(500);

    if (fetchErr || !Array.isArray(nullCancels) || nullCancels.length === 0) {
      return { success: true, repairedCount: 0 };
    }

    const orderIdMap = new Map<string, any>();
    const channelSnMap = new Map<string, any>();

    nullCancels.forEach(c => {
      if (c.order_sn) orderIdMap.set(String(c.order_sn).trim().toUpperCase(), c);
      if (c.channel_order_sn) channelSnMap.set(String(c.channel_order_sn).trim().toUpperCase(), c);
      if (c.barcode) channelSnMap.set(String(c.barcode).trim().toUpperCase(), c);
    });

    const targetOrderIds = Array.from(orderIdMap.keys());
    const targetChannelSns = Array.from(channelSnMap.keys());

    const newAwbRows: any[] = [];
    let updatedCount = 0;

    // 2. Cari di ginee_orders berdasarkan order_id
    for (let i = 0; i < targetOrderIds.length; i += 60) {
      const chunk = targetOrderIds.slice(i, i + 60);
      const { data: gineeMatches } = await supabase
        .from(GINEE_ORDERS_TABLE)
        .select('order_id, channel_order_sn, tracking_no, status, shop_name, channel')
        .in('order_id', chunk)
        .not('tracking_no', 'is', null);

      if (Array.isArray(gineeMatches)) {
        for (const gm of gineeMatches) {
          const trk = (gm.tracking_no || '').trim().toUpperCase();
          if (!trk || trk === '-' || !isValidAwbFormat(trk)) continue;

          const cancelRow = orderIdMap.get(String(gm.order_id).toUpperCase());
          if (cancelRow) {
            const isActuallyCancelled = gm.status === 'CANCELLED' || gm.status === 'CANCELED';
            if (!isActuallyCancelled) {
              // Jika pesanan di ginee_orders TIDAK BATAL (misal: READY_TO_SHIP, SHIPPED),
              // hapus entri cancel yang keliru ini dari cancelled_orders!
              await supabase
                .from(GINEE_CANCELLATIONS_TABLE)
                .delete()
                .eq('id', cancelRow.id);
              continue;
            }

            // A. Update row yang sudah ada
            await supabase
              .from(GINEE_CANCELLATIONS_TABLE)
              .update({ tracking_no: trk })
              .eq('id', cancelRow.id);

            // B. Siapkan row baru untuk AWB barcode
            newAwbRows.push({
              barcode: trk,
              tracking_no: trk,
              order_sn: gm.order_id,
              channel_order_sn: gm.channel_order_sn || cancelRow.channel_order_sn,
              cancelled_at: cancelRow.cancelled_at || new Date().toISOString(),
              cancelled_by: 'Auto-Reconciliation AWB',
              reason: cancelRow.reason || 'Dibatalkan di Marketplace / Ginee OMS',
              shop_name: gm.shop_name || cancelRow.shop_name,
              channel: gm.channel || cancelRow.channel,
              is_active: true,
            });

            updatedCount++;
          }
        }
      }
    }

    // 3. Cari di ginee_orders berdasarkan channel_order_sn
    for (let i = 0; i < targetChannelSns.length; i += 60) {
      const chunk = targetChannelSns.slice(i, i + 60);
      const { data: gineeMatches } = await supabase
        .from(GINEE_ORDERS_TABLE)
        .select('order_id, channel_order_sn, tracking_no, status, shop_name, channel')
        .in('channel_order_sn', chunk)
        .not('tracking_no', 'is', null);

      if (Array.isArray(gineeMatches)) {
        for (const gm of gineeMatches) {
          const trk = (gm.tracking_no || '').trim().toUpperCase();
          if (!trk || trk === '-' || !isValidAwbFormat(trk)) continue;

          const cancelRow = channelSnMap.get(String(gm.channel_order_sn).toUpperCase());
          if (cancelRow) {
            const isActuallyCancelled = gm.status === 'CANCELLED' || gm.status === 'CANCELED';
            if (!isActuallyCancelled) {
              await supabase
                .from(GINEE_CANCELLATIONS_TABLE)
                .delete()
                .eq('id', cancelRow.id);
              continue;
            }

            await supabase
              .from(GINEE_CANCELLATIONS_TABLE)
              .update({ tracking_no: trk })
              .eq('id', cancelRow.id);

            newAwbRows.push({
              barcode: trk,
              tracking_no: trk,
              order_sn: gm.order_id || cancelRow.order_sn,
              channel_order_sn: gm.channel_order_sn,
              cancelled_at: cancelRow.cancelled_at || new Date().toISOString(),
              cancelled_by: 'Auto-Reconciliation AWB',
              reason: cancelRow.reason || 'Dibatalkan di Marketplace / Ginee OMS',
              shop_name: gm.shop_name || cancelRow.shop_name,
              channel: gm.channel || cancelRow.channel,
              is_active: true,
            });

            updatedCount++;
          }
        }
      }
    }

    // 4. Masukkan AWB barcode yang baru ke cancelled_orders
    if (newAwbRows.length > 0) {
      const uniqueAwbMap = new Map<string, any>();
      newAwbRows.forEach(r => uniqueAwbMap.set(r.barcode, r));
      const finalAwbRows = Array.from(uniqueAwbMap.values());

      await supabase
        .from(GINEE_CANCELLATIONS_TABLE)
        .upsert(finalAwbRows, { onConflict: 'barcode' });

      console.log(`✓ [Reconciliation] ${finalAwbRows.length} resi kurir (AWB) baru berhasil ditambahkan ke cancelled_orders!`);
    }

    return { success: true, repairedCount: updatedCount };
  } catch (err: any) {
    console.warn('[Supabase] reconcileCancelledOrdersWithTrackings error:', err);
    return { success: false, repairedCount: 0 };
  }
}

/**
 * Sinkronisasi Real-Time: Mengambil data nomor resi unik (tracking_no) dari tabel cancelled_orders
 * di Supabase Ginee OMS (https://plltdvaxzxwsdtxlwnkf.supabase.co) dan memasukkannya ke
 * tabel cancelled_orders di Supabase utama Kalindo (Data Cancel Admin Panel).
 * Data yang sudah ada diabaikan (skip) sehingga tidak terjadi duplikasi.
 */
export async function syncGineeCancelledOrdersToKalindo(
  targetClient = mainSupabase,
  force = false
): Promise<{ success: boolean; totalGinee: number; newInserted: number; error?: string; skipped?: boolean }> {
  try {
    // 0. Cek apakah fitur sinkronisasi Ginee diaktifkan secara global (OFF toggle)
    if (!force) {
      const isEnabled = await isGineeSyncEnabled();
      if (!isEnabled) {
        console.log('[GineeSync] ⏸️ Sinkronisasi pembatalan Ginee ke Kalindo dilewati karena fitur sedang NONAKTIF (OFF).');
        return { success: true, totalGinee: 0, newInserted: 0, skipped: true };
      }
    }

    const uniqueGineeMap = new Map<string, any>();

    // 1. Ambil pesanan CANCELLED dari ginee_orders lalu cocokkan dengan batch_items (Label telah dicetak)
    // Karena endpoint list Ginee API tidak mengembalikan nomor resi kurir & status cetak label,
    // tabel batch_items (hasil cetak label admin) adalah sumber pasti untuk AWB + status "Label telah dicetak".
    const syncDays = force ? 7 : 3;
    const sinceDate = new Date(Date.now() - syncDays * 86400000).toISOString();
    const gineeCancelRows: any[] = [];
    const PAGE_LIMIT = 500;
    const maxPages = force ? 4 : 2;
    for (let page = 0; page < maxPages; page++) {
      const fromIdx = page * PAGE_LIMIT;
      const toIdx = fromIdx + PAGE_LIMIT - 1;
      const { data: pageRows, error: pageErr } = await supabase
        .from(GINEE_ORDERS_TABLE)
        .select('order_id, channel_order_sn, tracking_no, status, shop_name, channel, buyer_note, updated_at, raw_payload')
        .eq('status', 'CANCELLED')
        .gte('updated_at', sinceDate)
        .order('updated_at', { ascending: false })
        .range(fromIdx, toIdx);

      if (pageErr) {
        console.warn('[GineeSync] Gagal mengambil ginee_orders CANCELLED:', pageErr.message);
        break;
      }
      if (!Array.isArray(pageRows) || pageRows.length === 0) break;
      gineeCancelRows.push(...pageRows);
      if (pageRows.length < PAGE_LIMIT) break;
    }

    if (gineeCancelRows.length > 0) {
      const gMapByOrder = new Map<string, any>();
      const lookupIdsSet = new Set<string>();

      for (const g of gineeCancelRows) {
        const oid = String(g.order_id || '').trim().toUpperCase();
        const chSn = String(g.channel_order_sn || '').trim().toUpperCase();
        if (chSn) {
          gMapByOrder.set(chSn, g);
          lookupIdsSet.add(chSn);
        }
        if (oid) {
          gMapByOrder.set(oid, g);
          lookupIdsSet.add(oid);
        }

        // Juga cek jika ginee_orders sudah membawa flag PRINTED eksplisit + AWB valid (misal dari webhook)
        const rawP = g.raw_payload || {};
        const trk = String(g.tracking_no || '').trim().toUpperCase();
        const isExplicitPrinted = Boolean(
          rawP.isPrintWaybill === true ||
          String(rawP.shippingLabelStatus || '').toUpperCase() === 'PRINTED' ||
          String(rawP.printStatus || '').toUpperCase() === 'PRINTED' ||
          String(rawP.shippingDocumentInfo?.shippingLabelStatus || '').toUpperCase() === 'PRINTED'
        );
        if (isExplicitPrinted && trk && isValidAwbFormat(trk) && trk !== oid && trk !== chSn) {
          const cancelTimeVal =
            rawP.cancelTime ||
            rawP.cancelledTime ||
            rawP.cancelAt ||
            rawP.cancelledAt ||
            rawP.externalCancelAt ||
            rawP.externalCancelTime ||
            rawP.lastUpdateAt ||
            rawP.externalUpdateAt ||
            g.updated_at;
          uniqueGineeMap.set(trk, {
            tracking_no: trk,
            order_sn: oid || null,
            channel_order_sn: chSn || null,
            cancelled_at: safeIsoDate(cancelTimeVal) || new Date().toISOString(),
            reason: g.buyer_note || rawP.cancelReason || rawP.reason || (g.shop_name ? `Dibatalkan di Marketplace / Ginee OMS (${g.shop_name})` : 'Dibatalkan di Marketplace / Ginee OMS'),
            shop_name: g.shop_name || null,
            channel: g.channel || null,
          });
        }
      }

      // Cross-check batch_items secara paralel (8 slice x 100 order_id) untuk menemukan label yang sudah dicetak
      const lookupIds = Array.from(lookupIdsSet).slice(0, force ? 2000 : 800);
      const idSlices: string[][] = [];
      for (let i = 0; i < lookupIds.length; i += 100) {
        idSlices.push(lookupIds.slice(i, i + 100));
      }

      for (let i = 0; i < idSlices.length; i += 8) {
        const group = idSlices.slice(i, i + 8);
        const results = await Promise.all(
          group.map(slice =>
            targetClient
              .from('batch_items')
              .select('barcode, order_id')
              .in('order_id', slice)
          )
        );

        for (const res of results) {
          if (res.error || !Array.isArray(res.data)) continue;
          for (const b of res.data) {
            const awb = String(b.barcode || '').trim().toUpperCase();
            const matchedId = String(b.order_id || '').trim().toUpperCase();
            const g = gMapByOrder.get(matchedId);
            if (!g) continue;

            const oid = String(g.order_id || '').trim().toUpperCase();
            const chSn = String(g.channel_order_sn || '').trim().toUpperCase();
            if (!awb || !isValidAwbFormat(awb) || awb === oid || awb === chSn || awb === matchedId) continue;

            if (!uniqueGineeMap.has(awb)) {
              const rawP = g.raw_payload || {};
              const cancelTimeVal =
                rawP.cancelTime ||
                rawP.cancelledTime ||
                rawP.cancelAt ||
                rawP.cancelledAt ||
                rawP.externalCancelAt ||
                rawP.externalCancelTime ||
                rawP.lastUpdateAt ||
                rawP.externalUpdateAt ||
                g.updated_at;
              uniqueGineeMap.set(awb, {
                tracking_no: awb,
                order_sn: oid || null,
                channel_order_sn: chSn || null,
                cancelled_at: safeIsoDate(cancelTimeVal) || new Date().toISOString(),
                reason: g.buyer_note || rawP.cancelReason || rawP.reason || (g.shop_name ? `Dibatalkan di Marketplace / Ginee OMS (${g.shop_name})` : 'Dibatalkan di Marketplace / Ginee OMS'),
                shop_name: g.shop_name || null,
                channel: g.channel || null,
              });
            }
          }
        }
      }
    }

    // 1b. Juga periksa baris yang mungkin sudah punya tracking_no di cancelled_orders
    const { data: gineeCancels, error: gErr } = await supabase
      .from(GINEE_CANCELLATIONS_TABLE)
      .select('tracking_no, barcode, order_sn, channel_order_sn, cancelled_at, reason, shop_name, channel, is_active')
      .not('tracking_no', 'is', null)
      .order('cancelled_at', { ascending: false })
      .limit(1000);

    if (gErr && uniqueGineeMap.size === 0) {
      console.warn('[GineeSync] Gagal mengambil cancelled_orders dari Supabase Ginee:', gErr.message);
      return { success: false, totalGinee: 0, newInserted: 0, error: gErr.message };
    }

    if (Array.isArray(gineeCancels)) {
      for (const r of gineeCancels) {
        const trk = String(r.tracking_no || '').trim().toUpperCase();
        const oid = String(r.order_sn || '').trim().toUpperCase();
        const chSn = String(r.channel_order_sn || '').trim().toUpperCase();
        if (trk && isValidAwbFormat(trk) && trk !== oid && trk !== chSn && !uniqueGineeMap.has(trk)) {
          uniqueGineeMap.set(trk, r);
        }
      }
    }

    const allTrackings = Array.from(uniqueGineeMap.keys());
    if (allTrackings.length === 0) {
      return { success: true, totalGinee: 0, newInserted: 0 };
    }

    // 2b. Validasi status asli pesanan di ginee_orders:
    // Saring dan jangan biarkan nomor resi yang statusnya aktif / kirim masuk ke Data Cancel Kalindo!
    const activeTrackings = new Set<string>();
    const activeChannelSns = new Set<string>();
    const candidateChannelSns = Array.from(
      new Set(
        Array.from(uniqueGineeMap.values())
          .map(r => String(r.channel_order_sn || '').trim().toUpperCase())
          .filter(Boolean)
      )
    );

    for (let i = 0; i < allTrackings.length; i += 100) {
      const slice = allTrackings.slice(i, i + 100);
      const { data: gineeOrders } = await supabase
        .from(GINEE_ORDERS_TABLE)
        .select('tracking_no, status')
        .in('tracking_no', slice)
        .neq('status', 'CANCELLED');

      if (Array.isArray(gineeOrders)) {
        gineeOrders.forEach(go => {
          if (go.tracking_no) activeTrackings.add(String(go.tracking_no).trim().toUpperCase());
        });
      }
    }

    for (let i = 0; i < candidateChannelSns.length; i += 100) {
      const slice = candidateChannelSns.slice(i, i + 100);
      const { data: gineeOrders } = await supabase
        .from(GINEE_ORDERS_TABLE)
        .select('channel_order_sn, status')
        .in('channel_order_sn', slice)
        .neq('status', 'CANCELLED');

      if (Array.isArray(gineeOrders)) {
        gineeOrders.forEach(go => {
          if (go.channel_order_sn) activeChannelSns.add(String(go.channel_order_sn).trim().toUpperCase());
        });
      }
    }

    if (activeChannelSns.size > 0) {
      for (const [trk, r] of uniqueGineeMap.entries()) {
        const chSn = String(r.channel_order_sn || '').trim().toUpperCase();
        if (chSn && activeChannelSns.has(chSn)) {
          activeTrackings.add(trk);
        }
      }
    }

    // Jika ada nomor resi yang ternyata AKTIF di ginee_orders, bersihkan dari tabel Ginee cancelled_orders!
    if (activeTrackings.size > 0) {
      const activeList = Array.from(activeTrackings);
      for (let i = 0; i < activeList.length; i += 100) {
        const slice = activeList.slice(i, i + 100);
        await supabase
          .from(GINEE_CANCELLATIONS_TABLE)
          .delete()
          .in('tracking_no', slice);
        await supabase
          .from(GINEE_CANCELLATIONS_TABLE)
          .delete()
          .in('barcode', slice);
      }
    }

    // 3. Periksa resi yang sudah ada di tabel cancelled_orders Supabase utama (chunking per 100)
    const existingSet = new Set<string>();
    const chunkSize = 100;
    for (let i = 0; i < allTrackings.length; i += chunkSize) {
      const slice = allTrackings.slice(i, i + chunkSize);
      const { data: existingRows } = await targetClient
        .from('cancelled_orders')
        .select('barcode')
        .in('barcode', slice);

      if (existingRows) {
        existingRows.forEach(x => {
          if (x.barcode) existingSet.add(String(x.barcode).trim().toUpperCase());
        });
      }
    }

    // 4. Saring hanya data baru yang BENAR-BENAR BATAL dan BELUM ADA di tabel cancelled_orders utama
    const toInsert = Array.from(uniqueGineeMap.values()).filter(r => {
      const trk = String(r.tracking_no).trim().toUpperCase();
      // MUTLAK: Jangan masukkan jika ternyata aktif di ginee_orders!
      if (activeTrackings.has(trk)) return false;
      return !existingSet.has(trk);
    });

    if (toInsert.length > 0) {
      // 5. Masukkan data baru yang sah ke tabel cancelled_orders di Supabase utama
      const rowsToInsert = toInsert.map(r => ({
        barcode: String(r.tracking_no).trim().toUpperCase(),
        tracking_no: String(r.tracking_no).trim().toUpperCase(),
        order_sn: r.order_sn || null,
        channel_order_sn: r.channel_order_sn || null,
        cancelled_by: 'Ginee Sync Supabase',
        reason: r.reason || (r.shop_name ? `Dibatalkan di Marketplace / Ginee OMS (${r.shop_name})` : 'Dibatalkan di Marketplace / Ginee OMS'),
        cancelled_at: r.cancelled_at || new Date().toISOString(),
        shop_name: r.shop_name || null,
        channel: r.channel || null,
        is_active: true,
      }));

      for (let i = 0; i < rowsToInsert.length; i += chunkSize) {
        const batch = rowsToInsert.slice(i, i + chunkSize);
        const { error: insErr } = await targetClient
          .from('cancelled_orders')
          .upsert(batch, { onConflict: 'barcode', ignoreDuplicates: true });

        if (insErr) {
          console.warn('[GineeSync] Warning upserting to main cancelled_orders:', insErr.message);
        }
      }

      console.log(`✓ [GineeSync] Berhasil menyinkronkan ${toInsert.length} data cancel baru dari Ginee ke Supabase utama!`);
    }

    // 6. Pembersihan Otomatis di Supabase Utama Kalindo (Self-Healing):
    // Jika ada nomor resi di cancelled_orders Kalindo yang berasal dari Ginee,
    // tetapi nomor resi tersebut aktif/shipped di ginee_orders, HAPUS dari tabel cancelled_orders Kalindo!
    if (activeTrackings.size > 0) {
      const activeList = Array.from(activeTrackings);
      for (let i = 0; i < activeList.length; i += 100) {
        const slice = activeList.slice(i, i + 100);
        await targetClient
          .from('cancelled_orders')
          .delete()
          .in('barcode', slice)
          .or('cancelled_by.ilike.%Ginee%,cancelled_by.eq.Auto-Reconciliation AWB');
      }
    }

    return { success: true, totalGinee: uniqueGineeMap.size, newInserted: toInsert.length };
  } catch (err: any) {
    console.warn('[GineeSync] syncGineeCancelledOrdersToKalindo fatal error:', err);
    return { success: false, totalGinee: 0, newInserted: 0, error: err.message };
  }
}

// ==============================================================================
// PERSISTENSI RIWAYAT SCAN & KIRIM PER DEVICE_ID & SESI USER (SUPABASE VPS)
// ==============================================================================

export const GINEE_SCAN_KIRIM_HISTORY_TABLE = 'ginee_scan_kirim_history';

export interface VpsScanKirimHistoryInput {
  id: string;
  trackingNo: string;
  orderSn: string;
  channelOrderSn?: string;
  totalQty: number;
  totalAmount: number;
  timestamp: string;
  platform?: string;
  shopName?: string;
  logisticsProvider?: string;
  status: string;
  source?: 'SCAN' | 'RANDOM_DEV';
}

export interface VpsScanKirimSessionContext {
  deviceId: string;
  userEmail?: string;
  employeeName?: string;
  sessionId?: string;
}

/**
 * Mengembalikan tanggal kalender saat ini atau dari input dalam zona waktu WIB (Asia/Jakarta, UTC+7) berformat YYYY-MM-DD.
 */
export function getWibDateKey(input?: Date | number | string | null): string {
  const d = input instanceof Date ? input : input ? new Date(input) : new Date();
  const safeDate = Number.isNaN(d.getTime()) ? new Date() : d;
  try {
    const formatted = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(safeDate);
    if (/^\d{4}-\d{2}-\d{2}$/.test(formatted)) {
      return formatted;
    }
  } catch {}
  const wibMs = safeDate.getTime() + 7 * 60 * 60 * 1000;
  const w = new Date(wibMs);
  return `${w.getUTCFullYear()}-${String(w.getUTCMonth() + 1).padStart(2, '0')}-${String(w.getUTCDate()).padStart(2, '0')}`;
}

/**
 * Mengembalikan timestamp ISO awal hari ini pukul 00:00:00 WIB (UTC+7).
 */
export function getStartOfTodayWibIso(now?: Date | number): string {
  return `${getWibDateKey(now)}T00:00:00+07:00`;
}

/**
 * Menghapus otomatis Riwayat Scan & Kirim dari hari-hari sebelumnya (< 00:00:00 WIB hari ini)
 * pada tabel ginee_scan_kirim_history di Supabase VPS.
 */
export async function deleteExpiredVpsScanKirimHistory(
  deviceId: string,
  userEmail?: string
): Promise<boolean> {
  if (!mainSupabase || !deviceId) return false;
  try {
    const startOfTodayWib = getStartOfTodayWibIso();
    await mainSupabase
      .from(GINEE_SCAN_KIRIM_HISTORY_TABLE)
      .delete()
      .eq('device_id', deviceId)
      .lt('created_at', startOfTodayWib);

    const cleanEmail = (userEmail || '').toLowerCase().trim();
    if (cleanEmail) {
      await mainSupabase
        .from(GINEE_SCAN_KIRIM_HISTORY_TABLE)
        .delete()
        .eq('user_email', cleanEmail)
        .lt('created_at', startOfTodayWib);
    }
    return true;
  } catch (err: any) {
    console.warn('[ScanKirimVPS] deleteExpiredVpsScanKirimHistory error:', err?.message || err);
    return false;
  }
}

/**
 * Menyimpan satu atau banyak item Riwayat Scan & Kirim ke tabel ginee_scan_kirim_history di Supabase VPS.
 */
export async function saveScanKirimHistoryBatchToVps(
  items: VpsScanKirimHistoryInput[],
  ctx: VpsScanKirimSessionContext
): Promise<boolean> {
  if (!mainSupabase || !items || items.length === 0 || !ctx?.deviceId) return false;
  try {
    const cleanEmail = (ctx.userEmail || '').toLowerCase().trim();
    const cleanEmployee = (ctx.employeeName || '').trim();
    const cleanSessionId = (ctx.sessionId || `${cleanEmail.replace(/[^a-z0-9_-]/g, '_')}_${ctx.deviceId}`).trim();

    const rows = items.map((item, idx) => ({
      id: item.id,
      device_id: ctx.deviceId,
      user_email: cleanEmail,
      employee_name: cleanEmployee,
      session_id: cleanSessionId,
      tracking_no: item.trackingNo,
      order_sn: item.orderSn || '',
      channel_order_sn: item.channelOrderSn || item.orderSn || '',
      total_qty: Number(item.totalQty || 1),
      total_amount: Number(item.totalAmount || 0),
      platform: item.platform || 'Ginee OMS',
      shop_name: item.shopName || '',
      logistics_provider: item.logisticsProvider || '',
      status: item.status || 'Siap Kirim',
      scan_time_label: item.timestamp || '',
      source: item.source || 'SCAN',
      created_at: new Date(Date.now() - idx).toISOString(),
    }));

    const chunkSize = 100;
    for (let i = 0; i < rows.length; i += chunkSize) {
      const batch = rows.slice(i, i + chunkSize);
      const { error } = await mainSupabase
        .from(GINEE_SCAN_KIRIM_HISTORY_TABLE)
        .upsert(batch, { onConflict: 'id' });
      if (error) {
        console.warn('[ScanKirimVPS] Gagal menyimpan batch riwayat scan:', error.message);
        return false;
      }
    }
    return true;
  } catch (err: any) {
    console.warn('[ScanKirimVPS] saveScanKirimHistoryBatchToVps error:', err?.message || err);
    return false;
  }
}

/**
 * Mencari nomor resi kurir (AWB) asli dari batch_items (kolom barcode <-> order_id)
 * maupun ginee_orders (kolom tracking_no) berdasarkan daftar No. Pesanan / Order ID.
 */
async function lookupAwbsByOrderIdsFromSupabase(identifiers: string[]): Promise<Map<string, string>> {
  const awbMap = new Map<string, string>();
  const uniqueIds = Array.from(
    new Set(
      (identifiers || [])
        .map(v => String(v || '').trim().toUpperCase())
        .filter(v => v.length >= 4 && v !== '-')
    )
  );
  if (uniqueIds.length === 0) return awbMap;

  // 1. Cek batch_items (kolom barcode = nomor resi AWB, order_id = No. Pesanan toko)
  if (mainSupabase) {
    for (let i = 0; i < uniqueIds.length; i += 80) {
      const chunk = uniqueIds.slice(i, i + 80);
      try {
        const { data: batchRows } = await mainSupabase
          .from('batch_items')
          .select('barcode, order_id')
          .in('order_id', chunk);
        if (Array.isArray(batchRows)) {
          for (const row of batchRows) {
            const oid = String(row.order_id || '').trim().toUpperCase();
            const bc = String(row.barcode || '').trim().toUpperCase();
            if (oid && bc && isValidAwbFormat(bc) && bc !== oid && !awbMap.has(oid)) {
              awbMap.set(oid, bc);
            }
          }
        }
      } catch {}
    }
  }

  // 2. Fallback ke ginee_orders.tracking_no untuk yang belum ketemu di batch_items
  const unresolved = uniqueIds.filter(id => !awbMap.has(id));
  if (supabase && unresolved.length > 0) {
    for (let i = 0; i < unresolved.length; i += 80) {
      const chunk = unresolved.slice(i, i + 80);
      try {
        const { data: byChannel } = await supabase
          .from(GINEE_ORDERS_TABLE)
          .select('order_id, channel_order_sn, tracking_no')
          .in('channel_order_sn', chunk)
          .not('tracking_no', 'is', null);
        if (Array.isArray(byChannel)) {
          for (const row of byChannel) {
            const trk = String(row.tracking_no || '').trim().toUpperCase();
            if (!isValidAwbFormat(trk)) continue;
            const csn = String(row.channel_order_sn || '').trim().toUpperCase();
            const oid = String(row.order_id || '').trim().toUpperCase();
            if (csn && !awbMap.has(csn)) awbMap.set(csn, trk);
            if (oid && !awbMap.has(oid)) awbMap.set(oid, trk);
          }
        }
      } catch {}
    }
  }

  return awbMap;
}

/**
 * Melengkapi field trackingNo (AWB kurir) pada daftar GineeOrder dari rawPayload, batch_items, dan ginee_orders.
 */
export async function resolveOrderTrackingsFromSupabase(orders: GineeOrder[]): Promise<GineeOrder[]> {
  if (!orders || orders.length === 0) return [];

  const lookupKeys: string[] = [];
  for (const order of orders) {
    if (!order) continue;
    if (!isValidAwbFormat(order.trackingNo)) {
      const fromPayload = extractOrderTrackingNo(order.rawPayload || order);
      if (isValidAwbFormat(fromPayload)) {
        order.trackingNo = fromPayload;
      } else {
        if (order.channelOrderSn) lookupKeys.push(order.channelOrderSn);
        if (order.orderSn) lookupKeys.push(order.orderSn);
      }
    }
  }

  if (lookupKeys.length > 0) {
    const awbMap = await lookupAwbsByOrderIdsFromSupabase(lookupKeys);
    for (const order of orders) {
      if (!order || isValidAwbFormat(order.trackingNo)) continue;
      const csnKey = (order.channelOrderSn || '').trim().toUpperCase();
      const oidKey = (order.orderSn || '').trim().toUpperCase();
      const matchedAwb = (csnKey && awbMap.get(csnKey)) || (oidKey && awbMap.get(oidKey));
      if (matchedAwb && isValidAwbFormat(matchedAwb)) {
        order.trackingNo = matchedAwb;
        order.allTrackingNos = Array.from(new Set([matchedAwb, ...(order.allTrackingNos || [])]));
      }
    }
  }

  return orders;
}

/**
 * Mengambil pesanan acak yang PASTI memiliki Nomor Resi AWB valid + No. Pesanan dari Supabase VPS
 * (menggabungkan batch_items.barcode <-> order_id dan detail ginee_orders).
 */
export async function fetchRandomOrdersWithValidAwbFromSupabase(count: number): Promise<GineeOrder[]> {
  if (!mainSupabase || count <= 0) return [];
  try {
    const fetchLimit = Math.min(Math.max(count * 4, 120), 600);
    const { data: batchRows, error } = await mainSupabase
      .from('batch_items')
      .select('barcode, order_id, msku, qty, created_at')
      .not('order_id', 'is', null)
      .order('created_at', { ascending: false })
      .limit(fetchLimit);

    if (error || !Array.isArray(batchRows) || batchRows.length === 0) return [];

    const uniqueByKey = new Map<string, { barcode: string; orderId: string; msku?: string; qty: number }>();
    for (const row of batchRows) {
      const bc = String(row.barcode || '').trim().toUpperCase();
      const oid = String(row.order_id || '').trim().toUpperCase();
      if (!bc || !oid || bc === oid || !isValidAwbFormat(bc)) continue;
      if (!uniqueByKey.has(bc)) {
        uniqueByKey.set(bc, {
          barcode: bc,
          orderId: oid,
          msku: row.msku ? String(row.msku) : undefined,
          qty: Number(row.qty || 1),
        });
      }
    }

    const pool = Array.from(uniqueByKey.values());
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    const picked = pool.slice(0, count);
    if (picked.length === 0) return [];

    const orderMap = new Map<string, any>();
    if (supabase) {
      const orderIds = Array.from(new Set(picked.map(p => p.orderId)));
      for (let i = 0; i < orderIds.length; i += 80) {
        const chunk = orderIds.slice(i, i + 80);
        const { data: gRows } = await supabase
          .from(GINEE_ORDERS_TABLE)
          .select('*')
          .in('channel_order_sn', chunk);
        if (Array.isArray(gRows)) {
          for (const g of gRows) {
            if (g.channel_order_sn) orderMap.set(String(g.channel_order_sn).trim().toUpperCase(), g);
            if (g.order_id) orderMap.set(String(g.order_id).trim().toUpperCase(), g);
          }
        }
      }
    }

    return picked.map(p => {
      const g = orderMap.get(p.orderId);
      return {
        orderSn: g?.order_id || p.orderId,
        channelOrderSn: g?.channel_order_sn || p.orderId,
        platform: g?.channel || 'Marketplace',
        shopName: g?.shop_name || 'Kalindo Store',
        buyerName: g?.recipient_name || g?.buyer_name || '-',
        orderStatus: g?.status || 'READY_TO_SHIP',
        paymentStatus: 'PAID',
        orderTime: g?.created_at_ginee || g?.created_at || new Date().toISOString(),
        payTime: g?.payment_time || '-',
        shipByTime: g?.ship_by_date || '-',
        trackingNo: p.barcode,
        logisticsProvider: g?.courier || 'Logistik Standar',
        totalAmount: Number(g?.total_amount || 0),
        currency: g?.currency || 'IDR',
        items:
          Array.isArray(g?.items) && g.items.length > 0
            ? g.items
            : [
                {
                  sku: p.msku || '-',
                  msku: p.msku || '-',
                  productName: g?.product_name || `Produk Pesanan (${p.orderId})`,
                  qty: p.qty || 1,
                },
              ],
        note: g?.buyer_note || '',
        recipientName: g?.recipient_name || '-',
        recipientPhone: g?.recipient_phone || '-',
        recipientAddress: g?.recipient_address || '-',
        allTrackingNos: [p.barcode],
        rawPayload: g?.raw_payload || undefined,
      } as GineeOrder;
    });
  } catch (err: any) {
    console.warn('[ScanKirimVPS] fetchRandomOrdersWithValidAwbFromSupabase error:', err?.message || err);
    return [];
  }
}

/**
 * Mengambil Riwayat Scan & Kirim hari ini (WIB) dari Supabase VPS berdasarkan device_id utama.
 * Data dari hari WIB sebelumnya otomatis dihapus sebelum dimuat.
 * Jika ada baris lama yang kolom tracking_no-nya berisi SO.../kosong, otomatis diperbaiki dari batch_items / ginee_orders.
 * Jika device_id baru (mis. setelah hapus cache/data browser) dan hasilnya kosong,
 * fallback otomatis membaca berdasarkan user_email agar riwayat hari ini tetap pulih.
 */
export async function fetchScanKirimHistoryFromVps(
  deviceId: string,
  userEmail?: string
): Promise<VpsScanKirimHistoryInput[]> {
  if (!mainSupabase || !deviceId) return [];
  try {
    await deleteExpiredVpsScanKirimHistory(deviceId, userEmail);

    const todayWib = getWibDateKey();
    const startOfTodayWib = getStartOfTodayWibIso();

    const { data: byDevice, error: devErr } = await mainSupabase
      .from(GINEE_SCAN_KIRIM_HISTORY_TABLE)
      .select('*')
      .eq('device_id', deviceId)
      .gte('created_at', startOfTodayWib)
      .order('created_at', { ascending: false })
      .limit(500);

    if (devErr) {
      console.warn('[ScanKirimVPS] fetch by device_id warning:', devErr.message);
      return [];
    }

    let rows = (byDevice || []).filter((r: any) => !r.created_at || getWibDateKey(r.created_at) === todayWib);

    const cleanEmail = (userEmail || '').toLowerCase().trim();
    if (rows.length === 0 && cleanEmail) {
      const { data: byEmail, error: emailErr } = await mainSupabase
        .from(GINEE_SCAN_KIRIM_HISTORY_TABLE)
        .select('*')
        .eq('user_email', cleanEmail)
        .gte('created_at', startOfTodayWib)
        .order('created_at', { ascending: false })
        .limit(500);
      if (!emailErr && byEmail && byEmail.length > 0) {
        rows = byEmail.filter((r: any) => !r.created_at || getWibDateKey(r.created_at) === todayWib);
      }
    }

    // Backfill tracking_no jika ada baris yang tersimpan dengan SO... / bukan AWB valid
    const invalidRows = rows.filter((r: any) => !isValidAwbFormat(r.tracking_no));
    if (invalidRows.length > 0) {
      const lookupIds = invalidRows.flatMap((r: any) => [r.channel_order_sn, r.order_sn]).filter(Boolean);
      const awbMap = await lookupAwbsByOrderIdsFromSupabase(lookupIds);
      const fixes: { id: string; tracking_no: string }[] = [];

      rows = rows.map((r: any) => {
        if (isValidAwbFormat(r.tracking_no)) return r;
        const csnKey = String(r.channel_order_sn || '').trim().toUpperCase();
        const oidKey = String(r.order_sn || '').trim().toUpperCase();
        const resolvedAwb = (csnKey && awbMap.get(csnKey)) || (oidKey && awbMap.get(oidKey));
        if (resolvedAwb && isValidAwbFormat(resolvedAwb)) {
          fixes.push({ id: String(r.id), tracking_no: resolvedAwb });
          return { ...r, tracking_no: resolvedAwb };
        }
        return r;
      });

      if (fixes.length > 0) {
        Promise.all(
          fixes.map(f =>
            mainSupabase
              .from(GINEE_SCAN_KIRIM_HISTORY_TABLE)
              .update({ tracking_no: f.tracking_no })
              .eq('id', f.id)
          )
        ).catch(() => {});
      }
    }

    return rows.map((r: any) => ({
      id: String(r.id),
      trackingNo: String(r.tracking_no || ''),
      orderSn: String(r.channel_order_sn || r.order_sn || ''),
      channelOrderSn: String(r.channel_order_sn || r.order_sn || ''),
      totalQty: Number(r.total_qty || 1),
      totalAmount: Number(r.total_amount || 0),
      timestamp: String(r.scan_time_label || ''),
      platform: String(r.platform || 'Ginee OMS'),
      shopName: String(r.shop_name || ''),
      logisticsProvider: String(r.logistics_provider || ''),
      status: String(r.status || 'Siap Kirim'),
      source: r.source === 'RANDOM_DEV' ? 'RANDOM_DEV' : 'SCAN',
    }));
  } catch (err: any) {
    console.warn('[ScanKirimVPS] fetchScanKirimHistoryFromVps error:', err?.message || err);
    return [];
  }
}

/**
 * Menghapus 1 item riwayat scan dari tabel ginee_scan_kirim_history di Supabase VPS.
 */
export async function deleteScanKirimHistoryItemFromVps(
  deviceId: string,
  itemId: string,
  trackingNo?: string,
  userEmail?: string
): Promise<boolean> {
  if (!mainSupabase || !deviceId) return false;
  try {
    if (itemId) {
      await mainSupabase
        .from(GINEE_SCAN_KIRIM_HISTORY_TABLE)
        .delete()
        .eq('id', itemId);
    }
    if (trackingNo) {
      await mainSupabase
        .from(GINEE_SCAN_KIRIM_HISTORY_TABLE)
        .delete()
        .eq('device_id', deviceId)
        .eq('tracking_no', trackingNo);

      const cleanEmail = (userEmail || '').toLowerCase().trim();
      if (cleanEmail) {
        await mainSupabase
          .from(GINEE_SCAN_KIRIM_HISTORY_TABLE)
          .delete()
          .eq('user_email', cleanEmail)
          .eq('tracking_no', trackingNo);
      }
    }
    return true;
  } catch (err: any) {
    console.warn('[ScanKirimVPS] deleteScanKirimHistoryItemFromVps error:', err?.message || err);
    return false;
  }
}

/**
 * Menghapus seluruh Riwayat Scan & Kirim milik perangkat (dan fallback email) di Supabase VPS.
 */
export async function clearScanKirimHistoryFromVps(
  deviceId: string,
  userEmail?: string
): Promise<boolean> {
  if (!mainSupabase || !deviceId) return false;
  try {
    const { error: devErr } = await mainSupabase
      .from(GINEE_SCAN_KIRIM_HISTORY_TABLE)
      .delete()
      .eq('device_id', deviceId);

    if (devErr) {
      console.warn('[ScanKirimVPS] clear by device_id warning:', devErr.message);
    }

    const cleanEmail = (userEmail || '').toLowerCase().trim();
    if (cleanEmail) {
      await mainSupabase
        .from(GINEE_SCAN_KIRIM_HISTORY_TABLE)
        .delete()
        .eq('user_email', cleanEmail);
    }
    return true;
  } catch (err: any) {
    console.warn('[ScanKirimVPS] clearScanKirimHistoryFromVps error:', err?.message || err);
    return false;
  }
}

