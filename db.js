(() => {
    const DB_NAME = "calilog_workout_db";
    const DB_VERSION = 1;
    const DATA_VERSION = 1;
    const APP_ID = "calilog-workout";

    let dbInstance = null;

    // Helper promisify request IndexedDB
    function reqToPromise(req) {
        return new Promise((resolve, reject) => {
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    }

    function txDone(tx) {
        return new Promise((resolve, reject) => {
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error || new Error("Transaksi database gagal."));
            tx.onabort = () => reject(tx.error || new Error("Transaksi database dibatalkan."));
        });
    }

    // Tanggal lokal HP format YYYY-MM-DD
    function getTodayLocal() {
        const now = new Date();
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, "0");
        const d = String(now.getDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
    }

    // Hari dalam minggu dari string YYYY-MM-DD (0=Minggu .. 6=Sabtu)
    function getDayIndexFromDate(dateStr) {
        const [y, m, d] = dateStr.split("-").map(Number);
        return new Date(y, m - 1, d).getDay();
    }

    function makeId(prefix) {
        return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    }

    function isValidDateString(str) {
        if (typeof str !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(str)) {
            return false;
        }
        const [y, m, d] = str.split("-").map(Number);
        const dt = new Date(y, m - 1, d);
        return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
    }

    // Validasi ketat + migrasi data (untuk update versi & load backup JSON)
    function migrateData(raw) {
        if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
            throw new Error("Format file tidak valid (harus berupa objek JSON).");
        }

        if (raw.app !== undefined && raw.app !== APP_ID) {
            throw new Error("File ini bukan backup dari aplikasi Catat Workout.");
        }

        const version = raw.dataVersion !== undefined ? Number(raw.dataVersion) : 1;
        if (!Number.isInteger(version) || version < 1) {
            throw new Error("Nomor versi data tidak valid.");
        }
        if (version > DATA_VERSION) {
            throw new Error("Versi file backup lebih baru dari versi aplikasi ini.");
        }

        const payload = raw.data && typeof raw.data === "object" && !Array.isArray(raw.data)
            ? structuredClone(raw.data)
            : null;

        if (!payload) {
            throw new Error("Struktur backup tidak memiliki bagian 'data'.");
        }

        if (!Array.isArray(payload.jadwal)) {
            throw new Error("Data 'jadwal' tidak valid atau hilang.");
        }
        if (!Array.isArray(payload.gerakan)) {
            throw new Error("Data 'gerakan' tidak valid atau hilang.");
        }
        if (!Array.isArray(payload.riwayat)) {
            throw new Error("Data 'riwayat' tidak valid atau hilang.");
        }

        // Validasi & normalisasi gerakan
        const gerakanIdsSeen = new Set();
        const normalizedGerakan = payload.gerakan.map((g, idx) => {
            if (!g || typeof g !== "object") {
                throw new Error(`Data gerakan ke-${idx + 1} tidak valid.`);
            }
            if (typeof g.id !== "string" || !g.id.trim()) {
                throw new Error(`ID gerakan ke-${idx + 1} tidak valid.`);
            }
            if (gerakanIdsSeen.has(g.id)) {
                throw new Error(`Ditemukan ID gerakan ganda: ${g.id}`);
            }
            gerakanIdsSeen.add(g.id);

            const nama = typeof g.nama === "string" ? g.nama.trim() : "";
            if (!nama) {
                throw new Error(`Nama gerakan ke-${idx + 1} kosong.`);
            }
            if (g.tipe !== "rep" && g.tipe !== "detik") {
                throw new Error(`Tipe gerakan "${nama}" harus 'rep' atau 'detik'.`);
            }

            return {
                id: g.id,
                nama,
                tipe: g.tipe,
                aktif: g.aktif !== false
            };
        });

        // Validasi & normalisasi jadwal (pastikan 7 hari 0..6 lengkap)
        const jadwalMap = new Map();
        payload.jadwal.forEach((j, idx) => {
            if (!j || typeof j !== "object") {
                throw new Error(`Data jadwal ke-${idx + 1} tidak valid.`);
            }
            const dayId = Number(j.id);
            if (!Number.isInteger(dayId) || dayId < 0 || dayId > 6) {
                throw new Error(`ID hari jadwal ke-${idx + 1} tidak valid (harus 0-6).`);
            }
            if (typeof j.judul !== "string") {
                throw new Error(`Judul jadwal hari ke-${dayId} tidak valid.`);
            }
            if (!Array.isArray(j.gerakanIds)) {
                throw new Error(`Daftar gerakanIds hari ke-${dayId} harus berupa array.`);
            }
            j.gerakanIds.forEach((gid) => {
                if (typeof gid !== "string" || !gid.trim()) {
                    throw new Error(`Ada ID gerakan tidak valid pada jadwal hari ke-${dayId}.`);
                }
            });

            jadwalMap.set(dayId, {
                id: dayId,
                judul: j.judul.trim(),
                gerakanIds: [...j.gerakanIds]
            });
        });

        const normalizedJadwal = [];
        for (let day = 0; day < 7; day++) {
            const existing = jadwalMap.get(day);
            normalizedJadwal.push(
                existing || { id: day, judul: "", gerakanIds: [] }
            );
        }

        // Validasi & normalisasi riwayat
        const riwayatIdsSeen = new Set();
        const normalizedRiwayat = payload.riwayat.map((r, idx) => {
            if (!r || typeof r !== "object") {
                throw new Error(`Data riwayat ke-${idx + 1} tidak valid.`);
            }
            if (typeof r.id !== "string" || !r.id.trim()) {
                throw new Error(`ID riwayat ke-${idx + 1} tidak valid.`);
            }
            if (riwayatIdsSeen.has(r.id)) {
                throw new Error(`Ditemukan ID riwayat ganda: ${r.id}`);
            }
            riwayatIdsSeen.add(r.id);

            if (!isValidDateString(r.tanggal)) {
                throw new Error(`Tanggal riwayat ke-${idx + 1} tidak valid (${r.tanggal}).`);
            }
            if (typeof r.gerakanId !== "string" || !r.gerakanId.trim()) {
                throw new Error(`gerakanId riwayat ke-${idx + 1} tidak valid.`);
            }
            if (typeof r.namaGerakanSnapshot !== "string" || !r.namaGerakanSnapshot.trim()) {
                throw new Error(`Nama gerakan pada riwayat ke-${idx + 1} kosong.`);
            }
            if (r.tipeSnapshot !== "rep" && r.tipeSnapshot !== "detik") {
                throw new Error(`Tipe pada riwayat ke-${idx + 1} harus 'rep' atau 'detik'.`);
            }

            const nilai = Number(r.nilai);
            const setVal = Number(r.set);
            if (!Number.isFinite(nilai) || nilai < 1) {
                throw new Error(`Nilai pada riwayat ke-${idx + 1} tidak valid.`);
            }
            if (!Number.isFinite(setVal) || setVal < 1) {
                throw new Error(`Jumlah set pada riwayat ke-${idx + 1} tidak valid.`);
            }

            const dibuatPada = Number(r.dibuatPada);
            return {
                id: r.id,
                tanggal: r.tanggal,
                judulHariSnapshot: typeof r.judulHariSnapshot === "string" ? r.judulHariSnapshot.trim() : "",
                gerakanId: r.gerakanId,
                namaGerakanSnapshot: r.namaGerakanSnapshot.trim(),
                tipeSnapshot: r.tipeSnapshot,
                nilai: Math.round(nilai),
                set: Math.round(setVal),
                catatan: typeof r.catatan === "string" ? r.catatan.trim() : "",
                dibuatPada: Number.isFinite(dibuatPada) ? dibuatPada : Date.now()
            };
        });

        const rawMeta = payload.meta && typeof payload.meta === "object" && !Array.isArray(payload.meta)
            ? payload.meta
            : {};
        const lastBackupNum = rawMeta.lastBackupAt !== null && rawMeta.lastBackupAt !== undefined
            ? Number(rawMeta.lastBackupAt)
            : null;

        const normalizedMeta = {
            id: "app",
            dataVersion: DATA_VERSION,
            lastBackupAt: lastBackupNum !== null && Number.isFinite(lastBackupNum) ? lastBackupNum : null
        };

        return {
            app: APP_ID,
            dataVersion: DATA_VERSION,
            exportedAt: typeof raw.exportedAt === "string" ? raw.exportedAt : new Date().toISOString(),
            data: {
                jadwal: normalizedJadwal,
                gerakan: normalizedGerakan,
                riwayat: normalizedRiwayat,
                meta: normalizedMeta
            }
        };
    }

    async function openDB() {
        if (dbInstance) return dbInstance;

        const db = await new Promise((resolve, reject) => {
            const req = indexedDB.open(DB_NAME, DB_VERSION);

            req.onupgradeneeded = (event) => {
                const database = event.target.result;

                if (!database.objectStoreNames.contains("jadwal")) {
                    database.createObjectStore("jadwal", { keyPath: "id" });
                }
                if (!database.objectStoreNames.contains("gerakan")) {
                    database.createObjectStore("gerakan", { keyPath: "id" });
                }
                if (!database.objectStoreNames.contains("riwayat")) {
                    const store = database.createObjectStore("riwayat", { keyPath: "id" });
                    store.createIndex("tanggal", "tanggal", { unique: false });
                    store.createIndex("gerakanId", "gerakanId", { unique: false });
                }
                if (!database.objectStoreNames.contains("meta")) {
                    database.createObjectStore("meta", { keyPath: "id" });
                }
            };

            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });

        dbInstance = db;
        await initDefaultData();
        return dbInstance;
    }

    // Mulai kosong: 7 hari tanpa judul & tanpa gerakan
    async function initDefaultData() {
        const tx = dbInstance.transaction(["jadwal", "meta"], "readwrite");
        const jadwalStore = tx.objectStore("jadwal");
        const metaStore = tx.objectStore("meta");

        const existingCount = await reqToPromise(jadwalStore.count());
        if (existingCount === 0) {
            for (let day = 0; day < 7; day++) {
                jadwalStore.put({ id: day, judul: "", gerakanIds: [] });
            }
        }

        const existingMeta = await reqToPromise(metaStore.get("app"));
        if (!existingMeta) {
            metaStore.put({ id: "app", dataVersion: DATA_VERSION, lastBackupAt: null });
        }

        await txDone(tx);
    }

    async function requestPersistentStorage() {
        if (!navigator.storage || !navigator.storage.persist) {
            return { supported: false, persisted: false };
        }
        const already = await navigator.storage.persisted();
        if (already) return { supported: true, persisted: true };
        const granted = await navigator.storage.persist();
        return { supported: true, persisted: granted };
    }

    // --- CRUD Jadwal ---
    async function getAllJadwal() {
        const db = await openDB();
        const tx = db.transaction("jadwal", "readonly");
        const list = await reqToPromise(tx.objectStore("jadwal").getAll());
        return list.sort((a, b) => a.id - b.id);
    }

    async function getJadwalByDay(dayId) {
        const db = await openDB();
        const tx = db.transaction("jadwal", "readonly");
        return await reqToPromise(tx.objectStore("jadwal").get(Number(dayId)));
    }

    async function saveJadwal(jadwalObj) {
        const db = await openDB();
        const tx = db.transaction("jadwal", "readwrite");
        tx.objectStore("jadwal").put({
            id: Number(jadwalObj.id),
            judul: String(jadwalObj.judul || "").trim(),
            gerakanIds: Array.isArray(jadwalObj.gerakanIds) ? jadwalObj.gerakanIds : []
        });
        await txDone(tx);
    }

    // --- CRUD Gerakan ---
    async function getAllGerakan() {
        const db = await openDB();
        const tx = db.transaction("gerakan", "readonly");
        return await reqToPromise(tx.objectStore("gerakan").getAll());
    }

    async function getGerakanById(id) {
        const db = await openDB();
        const tx = db.transaction("gerakan", "readonly");
        return await reqToPromise(tx.objectStore("gerakan").get(id));
    }

    async function hasRiwayatForGerakan(gerakanId) {
        const db = await openDB();
        const tx = db.transaction("riwayat", "readonly");
        const index = tx.objectStore("riwayat").index("gerakanId");
        const count = await reqToPromise(index.count(gerakanId));
        return count > 0;
    }

    async function isGerakanUsedInAnyDay(gerakanId) {
        const allJadwal = await getAllJadwal();
        return allJadwal.some((j) => j.gerakanIds.includes(gerakanId));
    }

    async function saveGerakan(obj) {
        const db = await openDB();
        const existing = obj.id ? await getGerakanById(obj.id) : null;

        let tipe = obj.tipe === "detik" ? "detik" : "rep";
        if (existing && existing.tipe !== tipe) {
            const locked = await hasRiwayatForGerakan(existing.id);
            if (locked) {
                tipe = existing.tipe;
            }
        }

        const record = {
            id: existing ? existing.id : (obj.id || makeId("g")),
            nama: String(obj.nama || "").trim(),
            tipe,
            aktif: obj.aktif !== false
        };

        const tx = db.transaction("gerakan", "readwrite");
        tx.objectStore("gerakan").put(record);
        await txDone(tx);
        return record;
    }

    async function removeGerakanFromDay(dayId, gerakanId) {
        const jadwal = await getJadwalByDay(dayId);
        if (!jadwal) return;

        jadwal.gerakanIds = jadwal.gerakanIds.filter((id) => id !== gerakanId);
        await saveJadwal(jadwal);

        const stillUsed = await isGerakanUsedInAnyDay(gerakanId);
        if (!stillUsed) {
            const g = await getGerakanById(gerakanId);
            if (g) {
                g.aktif = false;
                const db = await openDB();
                const tx = db.transaction("gerakan", "readwrite");
                tx.objectStore("gerakan").put(g);
                await txDone(tx);
            }
        }
    }

    // --- CRUD Riwayat ---
    async function getAllRiwayat() {
        const db = await openDB();
        const tx = db.transaction("riwayat", "readonly");
        const list = await reqToPromise(tx.objectStore("riwayat").getAll());
        return list.sort((a, b) => b.dibuatPada - a.dibuatPada);
    }

    async function getRiwayatByTanggal(tanggal) {
        const db = await openDB();
        const tx = db.transaction("riwayat", "readonly");
        const index = tx.objectStore("riwayat").index("tanggal");
        const list = await reqToPromise(index.getAll(tanggal));
        return list.sort((a, b) => b.dibuatPada - a.dibuatPada);
    }

    async function getRiwayatByGerakan(gerakanId) {
        const db = await openDB();
        const tx = db.transaction("riwayat", "readonly");
        const index = tx.objectStore("riwayat").index("gerakanId");
        const list = await reqToPromise(index.getAll(gerakanId));
        return list.sort((a, b) => {
            if (a.tanggal !== b.tanggal) return b.tanggal.localeCompare(a.tanggal);
            return b.dibuatPada - a.dibuatPada;
        });
    }

    async function addRiwayat(entry) {
        const db = await openDB();
        const record = {
            id: makeId("r"),
            tanggal: entry.tanggal,
            judulHariSnapshot: entry.judulHariSnapshot || "",
            gerakanId: entry.gerakanId,
            namaGerakanSnapshot: entry.namaGerakanSnapshot,
            tipeSnapshot: entry.tipeSnapshot,
            nilai: Number(entry.nilai),
            set: Number(entry.set),
            catatan: String(entry.catatan || "").trim(),
            dibuatPada: Date.now()
        };
        const tx = db.transaction("riwayat", "readwrite");
        tx.objectStore("riwayat").put(record);
        await txDone(tx);
        return record;
    }

    async function updateRiwayat(id, changes) {
        const db = await openDB();
        const txGet = db.transaction("riwayat", "readonly");
        const existing = await reqToPromise(txGet.objectStore("riwayat").get(id));
        if (!existing) throw new Error("Catatan tidak ditemukan.");

        const tanggalBaru = changes.tanggal || existing.tanggal;
        let judulHariSnapshot = existing.judulHariSnapshot;

        if (tanggalBaru !== existing.tanggal) {
            const dayIdx = getDayIndexFromDate(tanggalBaru);
            const jadwalBaru = await getJadwalByDay(dayIdx);
            judulHariSnapshot = jadwalBaru ? jadwalBaru.judul : "";
        }

        const updated = {
            ...existing,
            tanggal: tanggalBaru,
            judulHariSnapshot,
            nilai: Number(changes.nilai),
            set: Number(changes.set),
            catatan: String(changes.catatan || "").trim()
        };

        const txPut = db.transaction("riwayat", "readwrite");
        txPut.objectStore("riwayat").put(updated);
        await txDone(txPut);
        return updated;
    }

    async function deleteRiwayat(id) {
        const db = await openDB();
        const tx = db.transaction("riwayat", "readwrite");
        tx.objectStore("riwayat").delete(id);
        await txDone(tx);
    }

    // --- Meta ---
    async function getMeta() {
        const db = await openDB();
        const tx = db.transaction("meta", "readonly");
        return await reqToPromise(tx.objectStore("meta").get("app"));
    }

    async function setMeta(partial) {
        const current = (await getMeta()) || { id: "app", dataVersion: DATA_VERSION, lastBackupAt: null };
        const updated = { ...current, ...partial, id: "app" };
        const db = await openDB();
        const tx = db.transaction("meta", "readwrite");
        tx.objectStore("meta").put(updated);
        await txDone(tx);
        return updated;
    }

    // --- Backup & Restore Atomik (Tahap 5) ---
    async function exportAllData() {
        const [jadwal, gerakan, riwayat, meta] = await Promise.all([
            getAllJadwal(),
            getAllGerakan(),
            getAllRiwayat(),
            getMeta()
        ]);

        const now = Date.now();
        const updatedMeta = {
            id: "app",
            dataVersion: DATA_VERSION,
            lastBackupAt: now
        };

        const payload = {
            app: APP_ID,
            dataVersion: DATA_VERSION,
            exportedAt: new Date(now).toISOString(),
            data: {
                jadwal,
                gerakan,
                riwayat,
                meta: updatedMeta
            }
        };

        await setMeta({ lastBackupAt: now });
        return payload;
    }

    // Seluruh data divalidasi dulu; penulisan dijalankan dalam 1 transaksi atomik.
    // Jika terjadi error di tengah jalan, IndexedDB otomatis membatalkan (rollback)
    // sehingga data lama tidak hilang.
    async function importAllData(validatedBackup) {
        const db = await openDB();
        const { jadwal, gerakan, riwayat, meta } = validatedBackup.data;

        const tx = db.transaction(["jadwal", "gerakan", "riwayat", "meta"], "readwrite");
        const jadwalStore = tx.objectStore("jadwal");
        const gerakanStore = tx.objectStore("gerakan");
        const riwayatStore = tx.objectStore("riwayat");
        const metaStore = tx.objectStore("meta");

        jadwalStore.clear();
        gerakanStore.clear();
        riwayatStore.clear();
        metaStore.clear();

        jadwal.forEach((j) => jadwalStore.put(j));
        gerakan.forEach((g) => gerakanStore.put(g));
        riwayat.forEach((r) => riwayatStore.put(r));
        metaStore.put(meta);

        await txDone(tx);
    }

    window.WorkoutDB = {
        DB_NAME,
        DB_VERSION,
        DATA_VERSION,
        APP_ID,
        getTodayLocal,
        getDayIndexFromDate,
        migrateData,
        openDB,
        requestPersistentStorage,
        getAllJadwal,
        getJadwalByDay,
        saveJadwal,
        getAllGerakan,
        getGerakanById,
        hasRiwayatForGerakan,
        isGerakanUsedInAnyDay,
        saveGerakan,
        removeGerakanFromDay,
        getAllRiwayat,
        getRiwayatByTanggal,
        getRiwayatByGerakan,
        addRiwayat,
        updateRiwayat,
        deleteRiwayat,
        getMeta,
        setMeta,
        exportAllData,
        importAllData
    };
})();