document.addEventListener("DOMContentLoaded", async () => {
    const DAYS_ORDER = [
        { id: 1, short: "Sen", full: "Senin" },
        { id: 2, short: "Sel", full: "Selasa" },
        { id: 3, short: "Rab", full: "Rabu" },
        { id: 4, short: "Kam", full: "Kamis" },
        { id: 5, short: "Jum", full: "Jumat" },
        { id: 6, short: "Sab", full: "Sabtu" },
        { id: 0, short: "Min", full: "Minggu" }
    ];

    const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

    const navButtons = document.querySelectorAll(".nav-btn");
    const screens = document.querySelectorAll(".screen");

    // State Layar Hari ini
    let selectedDate = window.WorkoutDB.getTodayLocal();
    let selectedScheduleDayId = window.WorkoutDB.getDayIndexFromDate(selectedDate);
    let expandedGerakanId = null;

    // Elemen Layar Hari ini
    const todayDateInputEl = document.getElementById("today-date-input");
    const todayScheduleDaySelectEl = document.getElementById("today-schedule-day-select");
    const todayScheduleTitleEl = document.getElementById("today-schedule-title");
    const todayProgressBadgeEl = document.getElementById("today-progress-badge");
    const todayStatusMsgEl = document.getElementById("today-status-msg");
    const todayGerakanListEl = document.getElementById("today-gerakan-list");

    // State Layar Riwayat
    let editingRiwayatId = null;

    // Elemen Layar Riwayat
    const riwayatStatusMsgEl = document.getElementById("riwayat-status-msg");
    const riwayatListEl = document.getElementById("riwayat-list");

    // Elemen Modal Edit Riwayat
    const editRiwayatModalEl = document.getElementById("edit-riwayat-modal");
    const editRiwayatNamaEl = document.getElementById("edit-riwayat-nama");
    const editRiwayatTanggalEl = document.getElementById("edit-riwayat-tanggal");
    const editRiwayatNilaiLabelEl = document.getElementById("edit-riwayat-nilai-label");
    const editRiwayatNilaiEl = document.getElementById("edit-riwayat-nilai");
    const editRiwayatSetEl = document.getElementById("edit-riwayat-set");
    const editRiwayatCatatanEl = document.getElementById("edit-riwayat-catatan");
    const editRiwayatCancelBtn = document.getElementById("edit-riwayat-cancel");
    const editRiwayatSaveBtn = document.getElementById("edit-riwayat-save");

    // Elemen Modal Detail & Rekor Gerakan
    const detailModalEl = document.getElementById("gerakan-detail-modal");
    const detailTitleEl = document.getElementById("gerakan-detail-title");
    const rekorSingleValEl = document.getElementById("rekor-single-val");
    const rekorSingleDateEl = document.getElementById("rekor-single-date");
    const rekorDailyValEl = document.getElementById("rekor-daily-val");
    const rekorDailyDateEl = document.getElementById("rekor-daily-date");
    const detailListEl = document.getElementById("gerakan-detail-list");
    const detailCloseBtn = document.getElementById("gerakan-detail-close");

    // State Layar Jadwal
    let selectedDayId = new Date().getDay();
    let editingGerakanId = null;

    // Elemen Layar Jadwal
    const dayPickerEl = document.getElementById("jadwal-day-picker");
    const dayNameEl = document.getElementById("jadwal-day-name");
    const judulInputEl = document.getElementById("jadwal-judul-input");
    const saveJudulBtn = document.getElementById("jadwal-save-judul-btn");
    const statusMsgEl = document.getElementById("jadwal-status-msg");
    const gerakanCountEl = document.getElementById("jadwal-gerakan-count");
    const gerakanListEl = document.getElementById("jadwal-gerakan-list");
    const existingCardEl = document.getElementById("jadwal-existing-card");
    const existingSelectEl = document.getElementById("jadwal-existing-select");
    const addExistingBtn = document.getElementById("jadwal-add-existing-btn");
    const newNamaInputEl = document.getElementById("new-gerakan-nama");
    const newTipeSelectEl = document.getElementById("new-gerakan-tipe");
    const addNewBtn = document.getElementById("new-gerakan-add-btn");

    // Elemen Modal Edit Gerakan
    const editModalEl = document.getElementById("edit-gerakan-modal");
    const editNamaInputEl = document.getElementById("edit-gerakan-nama");
    const editTipeSelectEl = document.getElementById("edit-gerakan-tipe");
    const editLockNoteEl = document.getElementById("edit-gerakan-lock-note");
    const editCancelBtn = document.getElementById("edit-gerakan-cancel");
    const editSaveBtn = document.getElementById("edit-gerakan-save");

    // Elemen Layar Data (Tahap 5)
    const dataLastBackupEl = document.getElementById("data-last-backup");
    const dataBackupWarningEl = document.getElementById("data-backup-warning");
    const dataBackupBtn = document.getElementById("data-backup-btn");
    const dataLoadInputEl = document.getElementById("data-load-input");
    const dataStatusMsgEl = document.getElementById("data-status-msg");
    const dataCopyReportBtn = document.getElementById("data-copy-report-btn");
    const dataReportPreviewEl = document.getElementById("data-report-preview");

    function switchScreen(targetId) {
        screens.forEach((screen) => {
            screen.classList.toggle("active", screen.id === targetId);
        });
        navButtons.forEach((btn) => {
            btn.classList.toggle("active", btn.dataset.target === targetId);
        });
        window.scrollTo({ top: 0 });

        if (targetId === "screen-hari-ini") {
            renderHariIniScreen();
        } else if (targetId === "screen-riwayat") {
            renderRiwayatScreen();
        } else if (targetId === "screen-jadwal") {
            renderJadwalScreen();
        } else if (targetId === "screen-data") {
            renderDataScreen();
        }
    }

    navButtons.forEach((btn) => {
        btn.addEventListener("click", () => switchScreen(btn.dataset.target));
    });

    function showTodayMessage(text) {
        todayStatusMsgEl.textContent = text;
        if (!text) return;
        setTimeout(() => {
            if (todayStatusMsgEl.textContent === text) {
                todayStatusMsgEl.textContent = "";
            }
        }, 2500);
    }

    function showRiwayatMessage(text) {
        riwayatStatusMsgEl.textContent = text;
        if (!text) return;
        setTimeout(() => {
            if (riwayatStatusMsgEl.textContent === text) {
                riwayatStatusMsgEl.textContent = "";
            }
        }, 2500);
    }

    function showJadwalMessage(text) {
        statusMsgEl.textContent = text;
        if (!text) return;
        setTimeout(() => {
            if (statusMsgEl.textContent === text) {
                statusMsgEl.textContent = "";
            }
        }, 2500);
    }

    function showDataMessage(text, isError = false) {
        dataStatusMsgEl.textContent = text;
        dataStatusMsgEl.classList.toggle("error", isError);
    }

    function getDayFullName(dayId) {
        const found = DAYS_ORDER.find((d) => d.id === Number(dayId));
        return found ? found.full : "";
    }

    function formatTipe(tipe) {
        return tipe === "detik" ? "Detik" : "Rep";
    }

    function formatDateShort(dateStr) {
        if (!dateStr) return "";
        const [y, m, d] = dateStr.split("-");
        return `${d}/${m}/${y}`;
    }

    function formatTimestamp(ts) {
        const d = new Date(ts);
        const day = String(d.getDate()).padStart(2, "0");
        const month = String(d.getMonth() + 1).padStart(2, "0");
        const year = d.getFullYear();
        const hour = String(d.getHours()).padStart(2, "0");
        const min = String(d.getMinutes()).padStart(2, "0");
        return `${day}/${month}/${year} ${hour}:${min}`;
    }

    // Kurangi n hari dari YYYY-MM-DD (waktu lokal)
    function subtractDays(dateStr, days) {
        const [y, m, d] = dateStr.split("-").map(Number);
        const dt = new Date(y, m - 1, d);
        dt.setDate(dt.getDate() - days);
        const yy = dt.getFullYear();
        const mm = String(dt.getMonth() + 1).padStart(2, "0");
        const dd = String(dt.getDate()).padStart(2, "0");
        return `${yy}-${mm}-${dd}`;
    }

    // ==========================================
    // LAYAR HARI INI (Tahap 3)
    // ==========================================
    async function renderHariIniScreen() {
        todayDateInputEl.value = selectedDate;
        todayScheduleDaySelectEl.value = String(selectedScheduleDayId);

        const [jadwal, allGerakan, dateRiwayat] = await Promise.all([
            window.WorkoutDB.getJadwalByDay(selectedScheduleDayId),
            window.WorkoutDB.getAllGerakan(),
            window.WorkoutDB.getRiwayatByTanggal(selectedDate)
        ]);

        const gerakanMap = new Map(allGerakan.map((g) => [g.id, g]));
        const gerakanIds = jadwal && Array.isArray(jadwal.gerakanIds) ? jadwal.gerakanIds : [];
        const dayGerakan = gerakanIds.map((id) => gerakanMap.get(id)).filter(Boolean);
        const hasSchedule = Boolean(jadwal && (jadwal.judul || dayGerakan.length > 0));

        const loggedCountMap = new Map();
        dateRiwayat.forEach((r) => {
            loggedCountMap.set(r.gerakanId, (loggedCountMap.get(r.gerakanId) || 0) + 1);
        });

        const completedCount = dayGerakan.filter((g) => loggedCountMap.has(g.id)).length;

        todayScheduleTitleEl.textContent = hasSchedule
            ? (jadwal.judul || getDayFullName(selectedScheduleDayId))
            : "Libur";
        todayProgressBadgeEl.textContent = `${completedCount} / ${dayGerakan.length}`;

        todayGerakanListEl.innerHTML = "";

        if (!hasSchedule) {
            const emptyCard = document.createElement("div");
            emptyCard.className = "card";
            const p = document.createElement("p");
            p.className = "muted";
            p.textContent = `Tidak ada jadwal untuk hari ${getDayFullName(selectedScheduleDayId)}. Kamu bisa membuka jadwal hari lain di atas atau mengaturnya di menu Jadwal.`;
            emptyCard.appendChild(p);
            todayGerakanListEl.appendChild(emptyCard);
            return;
        }

        if (dayGerakan.length === 0) {
            const emptyCard = document.createElement("div");
            emptyCard.className = "card";
            const p = document.createElement("p");
            p.className = "muted";
            p.textContent = "Jadwal ini belum memiliki gerakan. Tambahkan di menu Jadwal.";
            emptyCard.appendChild(p);
            todayGerakanListEl.appendChild(emptyCard);
            return;
        }

        if (expandedGerakanId && !dayGerakan.some((g) => g.id === expandedGerakanId)) {
            expandedGerakanId = null;
        }

        const lastEntries = await Promise.all(
            dayGerakan.map((g) => window.WorkoutDB.getRiwayatByGerakan(g.id))
        );

        dayGerakan.forEach((g, idx) => {
            const lastList = lastEntries[idx];
            const last = lastList.length > 0 ? lastList[0] : null;
            const loggedTodayCount = loggedCountMap.get(g.id) || 0;
            const isDone = loggedTodayCount > 0;
            const isExpanded = expandedGerakanId === g.id;
            const stepVal = g.tipe === "detik" ? 5 : 1;
            const unitLabel = g.tipe === "detik" ? "detik" : "rep";

            const card = document.createElement("div");
            card.className = `workout-card${isDone ? " done" : ""}`;

            const headerBtn = document.createElement("button");
            headerBtn.type = "button";
            headerBtn.className = "workout-header";
            headerBtn.setAttribute("aria-expanded", String(isExpanded));

            const headerMain = document.createElement("div");
            headerMain.className = "workout-header-main";

            const nameEl = document.createElement("p");
            nameEl.className = "workout-name";
            nameEl.textContent = g.nama;

            const subEl = document.createElement("p");
            subEl.className = "workout-sub";
            if (isDone) {
                subEl.textContent = `Tercatat ${loggedTodayCount}× tanggal ini`;
            } else if (last) {
                subEl.textContent = `Terakhir: ${last.nilai} ${unitLabel} × ${last.set} set`;
            } else {
                subEl.textContent = `Belum pernah dicatat (${formatTipe(g.tipe)})`;
            }

            headerMain.appendChild(nameEl);
            headerMain.appendChild(subEl);

            const checkEl = document.createElement("span");
            checkEl.className = "check-circle";
            checkEl.textContent = "✓";

            headerBtn.appendChild(headerMain);
            headerBtn.appendChild(checkEl);

            headerBtn.addEventListener("click", () => {
                expandedGerakanId = isExpanded ? null : g.id;
                renderHariIniScreen();
            });

            card.appendChild(headerBtn);

            if (isExpanded) {
                const body = document.createElement("div");
                body.className = "workout-body";

                const lastBox = document.createElement("div");
                lastBox.className = "last-note-box";
                if (last) {
                    const noteText = last.catatan ? ` — "${last.catatan}"` : "";
                    lastBox.innerHTML = `Terakhir (<strong>${formatDateShort(last.tanggal)}</strong>): <strong>${last.nilai} ${unitLabel} × ${last.set} set</strong>${noteText}`;
                } else {
                    lastBox.textContent = "Belum ada catatan sebelumnya.";
                }
                body.appendChild(lastBox);

                const defaultNilai = last ? last.nilai : (g.tipe === "detik" ? 30 : 10);
                const defaultSet = last ? last.set : 3;

                const nilaiGroup = document.createElement("div");
                nilaiGroup.className = "stepper-group";
                const nilaiLabel = document.createElement("label");
                nilaiLabel.className = "label";
                nilaiLabel.textContent = g.tipe === "detik" ? "Detik" : "Rep";
                const nilaiStepper = createStepper(defaultNilai, stepVal, 1);
                nilaiGroup.appendChild(nilaiLabel);
                nilaiGroup.appendChild(nilaiStepper.wrapper);
                body.appendChild(nilaiGroup);

                const setGroup = document.createElement("div");
                setGroup.className = "stepper-group";
                const setLabel = document.createElement("label");
                setLabel.className = "label";
                setLabel.textContent = "Set";
                const setStepper = createStepper(defaultSet, 1, 1);
                setGroup.appendChild(setLabel);
                setGroup.appendChild(setStepper.wrapper);
                body.appendChild(setGroup);

                const noteGroup = document.createElement("div");
                noteGroup.className = "stepper-group";
                const noteLabel = document.createElement("label");
                noteLabel.className = "label";
                noteLabel.textContent = "Catatan (opsional)";
                const noteInput = document.createElement("input");
                noteInput.type = "text";
                noteInput.className = "input";
                noteInput.placeholder = "Contoh: tempo pelan, istirahat 60 dtk";
                noteInput.autocomplete = "off";
                noteGroup.appendChild(noteLabel);
                noteGroup.appendChild(noteInput);
                body.appendChild(noteGroup);

                const saveBtn = document.createElement("button");
                saveBtn.type = "button";
                saveBtn.className = "btn btn-primary mt-16";
                saveBtn.textContent = "Simpan";
                saveBtn.addEventListener("click", async () => {
                    const nilai = Number(nilaiStepper.input.value);
                    const setVal = Number(setStepper.input.value);

                    if (!Number.isFinite(nilai) || nilai < 1) {
                        alert(`Nilai ${unitLabel} minimal 1.`);
                        nilaiStepper.input.focus();
                        return;
                    }
                    if (!Number.isFinite(setVal) || setVal < 1) {
                        alert("Jumlah set minimal 1.");
                        setStepper.input.focus();
                        return;
                    }

                    await window.WorkoutDB.addRiwayat({
                        tanggal: selectedDate,
                        judulHariSnapshot: jadwal ? jadwal.judul : "",
                        gerakanId: g.id,
                        namaGerakanSnapshot: g.nama,
                        tipeSnapshot: g.tipe,
                        nilai: Math.round(nilai),
                        set: Math.round(setVal),
                        catatan: noteInput.value.trim()
                    });

                    expandedGerakanId = null;
                    showTodayMessage(`${g.nama} tersimpan (${Math.round(nilai)} ${unitLabel} × ${Math.round(setVal)} set).`);
                    renderHariIniScreen();
                });

                body.appendChild(saveBtn);
                card.appendChild(body);
            }

            todayGerakanListEl.appendChild(card);
        });
    }

    function createStepper(initialValue, step, min) {
        const wrapper = document.createElement("div");
        wrapper.className = "stepper";

        const minusBtn = document.createElement("button");
        minusBtn.type = "button";
        minusBtn.className = "step-btn";
        minusBtn.textContent = "−";

        const input = document.createElement("input");
        input.type = "number";
        input.inputMode = "numeric";
        input.className = "input step-input";
        input.min = String(min);
        input.value = String(initialValue);

        const plusBtn = document.createElement("button");
        plusBtn.type = "button";
        plusBtn.className = "step-btn";
        plusBtn.textContent = "+";

        minusBtn.addEventListener("click", () => {
            const current = Number(input.value) || 0;
            input.value = String(Math.max(min, current - step));
        });

        plusBtn.addEventListener("click", () => {
            const current = Number(input.value) || 0;
            input.value = String(current + step);
        });

        wrapper.appendChild(minusBtn);
        wrapper.appendChild(input);
        wrapper.appendChild(plusBtn);
        return { wrapper, input };
    }

    todayDateInputEl.addEventListener("change", () => {
        if (!todayDateInputEl.value) {
            todayDateInputEl.value = window.WorkoutDB.getTodayLocal();
        }
        selectedDate = todayDateInputEl.value;
        selectedScheduleDayId = window.WorkoutDB.getDayIndexFromDate(selectedDate);
        expandedGerakanId = null;
        renderHariIniScreen();
    });

    todayScheduleDaySelectEl.addEventListener("change", () => {
        selectedScheduleDayId = Number(todayScheduleDaySelectEl.value);
        expandedGerakanId = null;
        renderHariIniScreen();
    });

    // ==========================================
    // LAYAR RIWAYAT (Tahap 4)
    // ==========================================
    async function renderRiwayatScreen() {
        const allRiwayat = await window.WorkoutDB.getAllRiwayat();
        riwayatListEl.innerHTML = "";

        if (allRiwayat.length === 0) {
            const emptyCard = document.createElement("div");
            emptyCard.className = "card";
            const p = document.createElement("p");
            p.className = "muted";
            p.textContent = "Belum ada catatan latihan.";
            emptyCard.appendChild(p);
            riwayatListEl.appendChild(emptyCard);
            return;
        }

        const groupedMap = new Map();
        allRiwayat.forEach((r) => {
            if (!groupedMap.has(r.tanggal)) {
                groupedMap.set(r.tanggal, []);
            }
            groupedMap.get(r.tanggal).push(r);
        });

        const sortedDates = Array.from(groupedMap.keys()).sort((a, b) => b.localeCompare(a));

        sortedDates.forEach((dateStr) => {
            const entries = groupedMap.get(dateStr);
            const snapshotTitles = entries.map((e) => e.judulHariSnapshot).filter(Boolean);
            const judulHari = snapshotTitles.length > 0 ? snapshotTitles[0] : "Libur";
            const dayName = getDayFullName(window.WorkoutDB.getDayIndexFromDate(dateStr));

            const card = document.createElement("div");
            card.className = "card";

            const header = document.createElement("div");
            header.className = "history-date-header";

            const dateTitle = document.createElement("h2");
            dateTitle.className = "history-date-title";
            dateTitle.textContent = `${dayName}, ${formatDateShort(dateStr)}`;

            const judulBadge = document.createElement("span");
            judulBadge.className = "badge";
            judulBadge.textContent = judulHari;

            header.appendChild(dateTitle);
            header.appendChild(judulBadge);
            card.appendChild(header);

            const listEl = document.createElement("div");
            listEl.className = "item-list";

            entries.forEach((r) => {
                const unitLabel = r.tipeSnapshot === "detik" ? "detik" : "rep";
                const row = document.createElement("div");
                row.className = "history-item";

                const info = document.createElement("div");
                info.className = "movement-info";

                const nameBtn = document.createElement("button");
                nameBtn.type = "button";
                nameBtn.className = "history-name-btn";
                nameBtn.textContent = r.namaGerakanSnapshot;
                nameBtn.addEventListener("click", () => {
                    openGerakanDetailModal(r.gerakanId, r.namaGerakanSnapshot, r.tipeSnapshot);
                });

                const valEl = document.createElement("p");
                valEl.className = "history-val";
                valEl.textContent = `${r.nilai} ${unitLabel} × ${r.set} set`;

                info.appendChild(nameBtn);
                info.appendChild(valEl);

                if (r.catatan) {
                    const noteEl = document.createElement("p");
                    noteEl.className = "history-note";
                    noteEl.textContent = r.catatan;
                    info.appendChild(noteEl);
                }

                const actions = document.createElement("div");
                actions.className = "movement-actions";

                const editBtn = document.createElement("button");
                editBtn.type = "button";
                editBtn.className = "btn btn-secondary btn-sm";
                editBtn.textContent = "Edit";
                editBtn.addEventListener("click", () => openEditRiwayatModal(r));

                const delBtn = document.createElement("button");
                delBtn.type = "button";
                delBtn.className = "btn btn-danger btn-sm";
                delBtn.textContent = "Hapus";
                delBtn.addEventListener("click", async () => {
                    const ok = confirm(
                        `Hapus catatan "${r.namaGerakanSnapshot}" (${r.nilai} ${unitLabel} × ${r.set} set) tanggal ${formatDateShort(r.tanggal)}?`
                    );
                    if (!ok) return;
                    await window.WorkoutDB.deleteRiwayat(r.id);
                    showRiwayatMessage("Catatan dihapus.");
                    renderRiwayatScreen();
                });

                actions.appendChild(editBtn);
                actions.appendChild(delBtn);

                row.appendChild(info);
                row.appendChild(actions);
                listEl.appendChild(row);
            });

            card.appendChild(listEl);
            riwayatListEl.appendChild(card);
        });
    }

    function openEditRiwayatModal(entry) {
        editingRiwayatId = entry.id;
        editRiwayatNamaEl.textContent = entry.namaGerakanSnapshot;
        editRiwayatTanggalEl.value = entry.tanggal;
        editRiwayatNilaiLabelEl.textContent = entry.tipeSnapshot === "detik" ? "Detik" : "Rep";
        editRiwayatNilaiEl.value = String(entry.nilai);
        editRiwayatSetEl.value = String(entry.set);
        editRiwayatCatatanEl.value = entry.catatan || "";
        editRiwayatModalEl.classList.remove("hidden");
    }

    function closeEditRiwayatModal() {
        editingRiwayatId = null;
        editRiwayatModalEl.classList.add("hidden");
    }

    editRiwayatCancelBtn.addEventListener("click", closeEditRiwayatModal);
    editRiwayatModalEl.addEventListener("click", (e) => {
        if (e.target === editRiwayatModalEl) closeEditRiwayatModal();
    });

    editRiwayatSaveBtn.addEventListener("click", async () => {
        if (!editingRiwayatId) return;

        const tanggalBaru = editRiwayatTanggalEl.value;
        const nilai = Number(editRiwayatNilaiEl.value);
        const setVal = Number(editRiwayatSetEl.value);

        if (!tanggalBaru) {
            alert("Tanggal tidak boleh kosong.");
            editRiwayatTanggalEl.focus();
            return;
        }
        if (!Number.isFinite(nilai) || nilai < 1) {
            alert("Nilai minimal 1.");
            editRiwayatNilaiEl.focus();
            return;
        }
        if (!Number.isFinite(setVal) || setVal < 1) {
            alert("Jumlah set minimal 1.");
            editRiwayatSetEl.focus();
            return;
        }

        await window.WorkoutDB.updateRiwayat(editingRiwayatId, {
            tanggal: tanggalBaru,
            nilai: Math.round(nilai),
            set: Math.round(setVal),
            catatan: editRiwayatCatatanEl.value.trim()
        });

        closeEditRiwayatModal();
        showRiwayatMessage("Catatan diperbarui.");
        renderRiwayatScreen();
    });

    async function openGerakanDetailModal(gerakanId, fallbackName, fallbackTipe) {
        const records = await window.WorkoutDB.getRiwayatByGerakan(gerakanId);
        const tipe = records.length > 0 ? records[0].tipeSnapshot : fallbackTipe;
        const unitLabel = tipe === "detik" ? "detik" : "rep";
        const nama = records.length > 0 ? records[0].namaGerakanSnapshot : fallbackName;

        detailTitleEl.textContent = nama;

        if (records.length === 0) {
            rekorSingleValEl.textContent = "-";
            rekorSingleDateEl.textContent = "";
            rekorDailyValEl.textContent = "-";
            rekorDailyDateEl.textContent = "";
            detailListEl.innerHTML = '<p class="muted small">Belum ada catatan.</p>';
            detailModalEl.classList.remove("hidden");
            return;
        }

        let bestSingle = records[0];
        const dailyTotals = new Map();

        records.forEach((r) => {
            if (r.nilai > bestSingle.nilai) {
                bestSingle = r;
            }
            const vol = r.nilai * r.set;
            dailyTotals.set(r.tanggal, (dailyTotals.get(r.tanggal) || 0) + vol);
        });

        let bestDailyDate = "";
        let bestDailyVal = 0;
        dailyTotals.forEach((total, tanggal) => {
            if (total > bestDailyVal || (total === bestDailyVal && tanggal > bestDailyDate)) {
                bestDailyVal = total;
                bestDailyDate = tanggal;
            }
        });

        rekorSingleValEl.textContent = `${bestSingle.nilai} ${unitLabel}`;
        rekorSingleDateEl.textContent = formatDateShort(bestSingle.tanggal);
        rekorDailyValEl.textContent = `${bestDailyVal} ${unitLabel}`;
        rekorDailyDateEl.textContent = formatDateShort(bestDailyDate);

        detailListEl.innerHTML = "";
        records.forEach((r) => {
            const item = document.createElement("div");
            item.className = "detail-entry";

            const top = document.createElement("div");
            top.className = "detail-entry-top";

            const dateEl = document.createElement("span");
            dateEl.className = "muted";
            dateEl.textContent = formatDateShort(r.tanggal);

            const valEl = document.createElement("strong");
            valEl.textContent = `${r.nilai} ${unitLabel} × ${r.set} set`;

            top.appendChild(dateEl);
            top.appendChild(valEl);
            item.appendChild(top);

            if (r.catatan) {
                const noteEl = document.createElement("p");
                noteEl.className = "history-note";
                noteEl.textContent = r.catatan;
                item.appendChild(noteEl);
            }

            detailListEl.appendChild(item);
        });

        detailModalEl.classList.remove("hidden");
    }

    function closeGerakanDetailModal() {
        detailModalEl.classList.add("hidden");
    }

    detailCloseBtn.addEventListener("click", closeGerakanDetailModal);
    detailModalEl.addEventListener("click", (e) => {
        if (e.target === detailModalEl) closeGerakanDetailModal();
    });

    // ==========================================
    // LAYAR JADWAL (Tahap 2)
    // ==========================================
    async function renderJadwalScreen() {
        const allJadwal = await window.WorkoutDB.getAllJadwal();
        const allGerakan = await window.WorkoutDB.getAllGerakan();

        const jadwalMap = new Map(allJadwal.map((j) => [Number(j.id), j]));
        const gerakanMap = new Map(allGerakan.map((g) => [g.id, g]));
        const currentJadwal = jadwalMap.get(Number(selectedDayId)) || {
            id: selectedDayId,
            judul: "",
            gerakanIds: []
        };

        dayPickerEl.innerHTML = "";
        DAYS_ORDER.forEach((day) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "day-pill";
            btn.textContent = day.short;

            const j = jadwalMap.get(day.id);
            if (j && (j.judul || j.gerakanIds.length > 0)) {
                btn.classList.add("has-schedule");
            }
            if (day.id === Number(selectedDayId)) {
                btn.classList.add("active");
            }

            btn.addEventListener("click", () => {
                selectedDayId = day.id;
                statusMsgEl.textContent = "";
                renderJadwalScreen();
            });

            dayPickerEl.appendChild(btn);
        });

        dayNameEl.textContent = getDayFullName(selectedDayId);
        judulInputEl.value = currentJadwal.judul || "";

        const dayGerakan = currentJadwal.gerakanIds
            .map((id) => gerakanMap.get(id))
            .filter(Boolean);

        gerakanCountEl.textContent = String(dayGerakan.length);
        gerakanListEl.innerHTML = "";

        if (dayGerakan.length === 0) {
            const empty = document.createElement("p");
            empty.className = "muted small";
            empty.textContent = "Belum ada gerakan di hari ini.";
            gerakanListEl.appendChild(empty);
        } else {
            dayGerakan.forEach((g) => {
                const row = document.createElement("div");
                row.className = "movement-row";

                const info = document.createElement("div");
                info.className = "movement-info";

                const nameEl = document.createElement("p");
                nameEl.className = "movement-name";
                nameEl.textContent = g.nama;

                const metaEl = document.createElement("p");
                metaEl.className = "movement-meta";
                metaEl.textContent = `Tipe: ${formatTipe(g.tipe)}`;

                info.appendChild(nameEl);
                info.appendChild(metaEl);

                const actions = document.createElement("div");
                actions.className = "movement-actions";

                const editBtn = document.createElement("button");
                editBtn.type = "button";
                editBtn.className = "btn btn-secondary btn-sm";
                editBtn.textContent = "Ubah";
                editBtn.addEventListener("click", () => openEditGerakanModal(g.id));

                const delBtn = document.createElement("button");
                delBtn.type = "button";
                delBtn.className = "btn btn-danger btn-sm";
                delBtn.textContent = "Hapus";
                delBtn.addEventListener("click", async () => {
                    const ok = confirm(
                        `Hapus "${g.nama}" dari hari ${getDayFullName(selectedDayId)}?\n\nRiwayat lama dan jadwal hari lain tidak akan terhapus.`
                    );
                    if (!ok) return;
                    await window.WorkoutDB.removeGerakanFromDay(selectedDayId, g.id);
                    renderJadwalScreen();
                });

                actions.appendChild(editBtn);
                actions.appendChild(delBtn);

                row.appendChild(info);
                row.appendChild(actions);
                gerakanListEl.appendChild(row);
            });
        }

        const availableExisting = allGerakan
            .filter((g) => !currentJadwal.gerakanIds.includes(g.id))
            .sort((a, b) => a.nama.localeCompare(b.nama, "id"));

        existingSelectEl.innerHTML = '<option value="">-- Pilih gerakan --</option>';
        availableExisting.forEach((g) => {
            const opt = document.createElement("option");
            opt.value = g.id;
            opt.textContent = `${g.nama} (${formatTipe(g.tipe)})`;
            existingSelectEl.appendChild(opt);
        });

        existingCardEl.classList.toggle("hidden", availableExisting.length === 0);
    }

    async function openEditGerakanModal(gerakanId) {
        const g = await window.WorkoutDB.getGerakanById(gerakanId);
        if (!g) return;

        editingGerakanId = g.id;
        editNamaInputEl.value = g.nama;
        editTipeSelectEl.value = g.tipe;

        const locked = await window.WorkoutDB.hasRiwayatForGerakan(g.id);
        editTipeSelectEl.disabled = locked;
        editLockNoteEl.classList.toggle("hidden", !locked);

        editModalEl.classList.remove("hidden");
        editNamaInputEl.focus();
    }

    function closeEditGerakanModal() {
        editingGerakanId = null;
        editModalEl.classList.add("hidden");
    }

    saveJudulBtn.addEventListener("click", async () => {
        const current = await window.WorkoutDB.getJadwalByDay(selectedDayId);
        const judulBaru = judulInputEl.value.trim();

        await window.WorkoutDB.saveJadwal({
            id: selectedDayId,
            judul: judulBaru,
            gerakanIds: current ? current.gerakanIds : []
        });

        showJadwalMessage(judulBaru ? "Judul tersimpan." : "Diatur sebagai Libur.");
        renderJadwalScreen();
    });

    addExistingBtn.addEventListener("click", async () => {
        const gerakanId = existingSelectEl.value;
        if (!gerakanId) return;

        const g = await window.WorkoutDB.getGerakanById(gerakanId);
        if (!g) return;

        if (!g.aktif) {
            await window.WorkoutDB.saveGerakan({ ...g, aktif: true });
        }

        const current = await window.WorkoutDB.getJadwalByDay(selectedDayId);
        if (!current.gerakanIds.includes(gerakanId)) {
            current.gerakanIds.push(gerakanId);
            await window.WorkoutDB.saveJadwal(current);
        }

        renderJadwalScreen();
    });

    addNewBtn.addEventListener("click", async () => {
        const nama = newNamaInputEl.value.trim();
        const tipe = newTipeSelectEl.value === "detik" ? "detik" : "rep";

        if (!nama) {
            alert("Nama gerakan tidak boleh kosong.");
            newNamaInputEl.focus();
            return;
        }

        const allGerakan = await window.WorkoutDB.getAllGerakan();
        const duplikat = allGerakan.find(
            (g) => g.nama.toLowerCase() === nama.toLowerCase()
        );
        if (duplikat) {
            alert(
                `Gerakan "${duplikat.nama}" sudah ada. Gunakan bagian "Pilih Gerakan yang Sudah Ada" agar tidak dobel.`
            );
            return;
        }

        const saved = await window.WorkoutDB.saveGerakan({
            nama,
            tipe,
            aktif: true
        });

        const current = await window.WorkoutDB.getJadwalByDay(selectedDayId);
        current.gerakanIds.push(saved.id);
        await window.WorkoutDB.saveJadwal(current);

        newNamaInputEl.value = "";
        newTipeSelectEl.value = "rep";
        renderJadwalScreen();
    });

    editCancelBtn.addEventListener("click", closeEditGerakanModal);
    editModalEl.addEventListener("click", (e) => {
        if (e.target === editModalEl) closeEditGerakanModal();
    });

    editSaveBtn.addEventListener("click", async () => {
        if (!editingGerakanId) return;
        const namaBaru = editNamaInputEl.value.trim();
        if (!namaBaru) {
            alert("Nama gerakan tidak boleh kosong.");
            editNamaInputEl.focus();
            return;
        }

        const g = await window.WorkoutDB.getGerakanById(editingGerakanId);
        if (!g) return;

        await window.WorkoutDB.saveGerakan({
            id: g.id,
            nama: namaBaru,
            tipe: editTipeSelectEl.value,
            aktif: g.aktif
        });

        closeEditGerakanModal();
        renderJadwalScreen();
    });

    // ==========================================
    // LAYAR DATA (Tahap 5)
    // ==========================================
    async function renderDataScreen() {
        const meta = await window.WorkoutDB.getMeta();
        const lastBackupAt = meta && meta.lastBackupAt ? Number(meta.lastBackupAt) : null;

        if (!lastBackupAt) {
            dataLastBackupEl.textContent = "Belum pernah backup";
            dataBackupWarningEl.textContent = "Kamu belum pernah membuat backup. Simpan file JSON agar data aman.";
            dataBackupWarningEl.classList.remove("hidden");
            return;
        }

        dataLastBackupEl.textContent = formatTimestamp(lastBackupAt);
        const isOverdue = (Date.now() - lastBackupAt) > SEVEN_DAYS_MS;
        dataBackupWarningEl.textContent = "Sudah lebih dari 7 hari sejak backup terakhir. Sebaiknya backup datamu ke file JSON.";
        dataBackupWarningEl.classList.toggle("hidden", !isOverdue);
    }

    // Backup semua data ke JSON
    dataBackupBtn.addEventListener("click", async () => {
        try {
            const payload = await window.WorkoutDB.exportAllData();
            const jsonStr = JSON.stringify(payload, null, 2);
            const blob = new Blob([jsonStr], { type: "application/json" });
            const url = URL.createObjectURL(blob);

            const dateTag = window.WorkoutDB.getTodayLocal();
            const a = document.createElement("a");
            a.href = url;
            a.download = `backup-workout-${dateTag}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            showDataMessage("Backup JSON berhasil diunduh.");
            await renderDataScreen();
        } catch (err) {
            showDataMessage(`Gagal membuat backup: ${err.message}`, true);
        }
    });

    // Load dari file JSON (validasi seluruh isi dulu, konfirmasi, impor 1 transaksi)
    dataLoadInputEl.addEventListener("change", async () => {
        const file = dataLoadInputEl.files && dataLoadInputEl.files[0];
        dataLoadInputEl.value = "";
        if (!file) return;

        try {
            const text = await file.text();
            let parsed;
            try {
                parsed = JSON.parse(text);
            } catch {
                throw new Error("Isi file bukan format JSON yang valid.");
            }

            // Periksa & migrasi seluruh isi file sebelum menyentuh database
            const validated = window.WorkoutDB.migrateData(parsed);

            const totalGerakan = validated.data.gerakan.length;
            const totalRiwayat = validated.data.riwayat.length;
            const ok = confirm(
                `File backup valid (versi ${validated.dataVersion}).\n` +
                `Isi: ${totalGerakan} gerakan, ${totalRiwayat} catatan riwayat.\n\n` +
                `Data saat ini akan ditimpa seluruhnya. Lanjutkan?`
            );

            if (!ok) {
                showDataMessage("Load data dibatalkan.");
                return;
            }

            await window.WorkoutDB.importAllData(validated);
            expandedGerakanId = null;
            showDataMessage("Data berhasil dipulihkan dari file backup.");
            await renderDataScreen();
        } catch (err) {
            showDataMessage(`Gagal memuat file: ${err.message}`, true);
        }
    });

    // Buat laporan teks 4 minggu terakhir (28 hari) untuk dikirim ke AI
    async function buildAIReportText() {
        const [allJadwal, allGerakan, allRiwayat] = await Promise.all([
            window.WorkoutDB.getAllJadwal(),
            window.WorkoutDB.getAllGerakan(),
            window.WorkoutDB.getAllRiwayat()
        ]);

        const jadwalMap = new Map(allJadwal.map((j) => [Number(j.id), j]));
        const gerakanMap = new Map(allGerakan.map((g) => [g.id, g]));
        const todayStr = window.WorkoutDB.getTodayLocal();
        const startStr = subtractDays(todayStr, 27); // 28 hari (4 minggu)

        const lines = [];
        lines.push("LAPORAN LATIHAN (4 Minggu Terakhir)");
        lines.push(`Tanggal laporan: ${formatDateShort(todayStr)}`);
        lines.push(`Periode catatan: ${formatDateShort(startStr)} - ${formatDateShort(todayStr)}`);
        lines.push("");
        lines.push("JADWAL SAAT INI");

        DAYS_ORDER.forEach((day) => {
            const j = jadwalMap.get(day.id);
            const dayGerakan = j && Array.isArray(j.gerakanIds)
                ? j.gerakanIds.map((id) => gerakanMap.get(id)).filter(Boolean)
                : [];
            const hasSchedule = Boolean(j && (j.judul || dayGerakan.length > 0));

            if (!hasSchedule) {
                lines.push(`- ${day.full}: Libur`);
            } else {
                const title = j.judul || "Tanpa judul";
                const movesText = dayGerakan.length > 0
                    ? dayGerakan.map((g) => `${g.nama} [${g.tipe}]`).join(", ")
                    : "belum ada gerakan";
                lines.push(`- ${day.full}: ${title} (${movesText})`);
            }
        });

        lines.push("");
        lines.push("CATATAN 4 MINGGU TERAKHIR PER GERAKAN");

        const recent = allRiwayat.filter((r) => r.tanggal >= startStr && r.tanggal <= todayStr);

        if (recent.length === 0) {
            lines.push("(Belum ada catatan latihan dalam 4 minggu terakhir)");
            return lines.join("\n");
        }

        // Kelompokkan per gerakanId
        const byGerakan = new Map();
        recent.forEach((r) => {
            if (!byGerakan.has(r.gerakanId)) {
                byGerakan.set(r.gerakanId, {
                    nama: r.namaGerakanSnapshot,
                    tipe: r.tipeSnapshot,
                    entries: []
                });
            }
            byGerakan.get(r.gerakanId).entries.push(r);
        });

        const sortedGroups = Array.from(byGerakan.values()).sort((a, b) =>
            a.nama.localeCompare(b.nama, "id")
        );

        sortedGroups.forEach((group) => {
            const unitLabel = group.tipe === "detik" ? "detik" : "rep";
            lines.push("");
            lines.push(`${group.nama} (${unitLabel})`);

            const sortedEntries = group.entries.sort((a, b) => {
                if (a.tanggal !== b.tanggal) return b.tanggal.localeCompare(a.tanggal);
                return b.dibuatPada - a.dibuatPada;
            });

            sortedEntries.forEach((e) => {
                const notePart = e.catatan ? ` | Catatan: ${e.catatan}` : "";
                lines.push(`- ${formatDateShort(e.tanggal)}: ${e.nilai} ${unitLabel} × ${e.set} set${notePart}`);
            });
        });

        return lines.join("\n");
    }

    dataCopyReportBtn.addEventListener("click", async () => {
        try {
            const reportText = await buildAIReportText();
            dataReportPreviewEl.value = reportText;
            dataReportPreviewEl.classList.remove("hidden");

            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(reportText);
            } else {
                dataReportPreviewEl.select();
                document.execCommand("copy");
            }

            showDataMessage("Laporan teks berhasil disalin.");
        } catch (err) {
            showDataMessage(`Gagal menyalin otomatis, silakan salin manual dari kotak di bawah.`, true);
        }
    });

    // ==========================================
    // INISIALISASI
    // ==========================================
    try {
        await window.WorkoutDB.openDB();
        await window.WorkoutDB.requestPersistentStorage();
        await renderHariIniScreen();
    } catch (err) {
        todayStatusMsgEl.textContent = `Gagal membuka database: ${err.message}`;
    }

    // ==========================================
    // SERVICE WORKER / PWA (Tahap 6)
    // ==========================================
    if ("serviceWorker" in navigator) {
        window.addEventListener("load", () => {
            navigator.serviceWorker
                .register("./sw.js", { scope: "./" })
                .then((reg) => {
                    reg.update();
                })
                .catch((err) => {
                    console.warn("Gagal mendaftarkan service worker:", err);
                });
        });
    }
});