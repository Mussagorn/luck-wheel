const prizeColors = ["#f36c68", "#f5a64a", "#f1d45b", "#63c994", "#52b9c9", "#8c7bea", "#d66bb1", "#6f9ff2", "#db7954", "#79bd65"];
const initialPunishments = [
  "ร้องเพลง 10 วิ",
  "เต้น 15 วิ",
  "ชมเพื่อน 3 ข้อ",
  "เลียนเสียงสัตว์",
  "ใบ้คำ 20 วิ",
  "พูดลิ้นพัน 3 รอบ",
  "ท่าซูเปอร์ฮีโร่",
  "เล่ามุก 1 เรื่อง",
  "พูดเหมือนผู้ประกาศ 15 วิ",
  "เดินสโลว์โมชั่น 5 ก้าว",
  "แต่งกลอน 2 บรรทัด",
  "แนะนำตัวเหมือนดารา",
  "ทำท่าดีใจ 10 วิ",
  "คิดคำขวัญให้กลุ่ม",
  "บอกชื่ออาหาร 5 อย่างใน 10 วิ",
  "เล่าเรื่องชวนหัวเราะ 1 เรื่อง",
  "พูดชมตัวเอง 3 ข้อ",
  "ใบ้ชื่อหนังให้คนอื่นทาย",
];
const prizes = [];
const TOTAL_WEIGHT_UNITS = 1000;

function createInitialPrizes() {
  return initialPunishments.map((label, index) => ({
    id: `initial-${index}`,
    label,
    color: prizeColors[index % prizeColors.length],
  }));
}

const canvas = document.querySelector("#wheel");
const context = canvas.getContext("2d");
let reduceCanvasEffects = window.matchMedia("(max-width: 760px), (pointer: coarse)").matches;
const appRoot = document.querySelector(".app");
const wheelButton = document.querySelector("#wheelButton");
const fullscreenButton = document.querySelector("#fullscreenButton");
const exitWheelModeButton = document.querySelector("#exitWheelMode");
const entryForm = document.querySelector("#entryForm");
const entryInput = document.querySelector("#entryInput");
const addButton = entryForm.querySelector(".add-button");
const cancelEditButton = document.querySelector("#cancelEditButton");
const deleteAllButton = document.querySelector("#deleteAllButton");
const spinHint = document.querySelector("#spinHint");
const prizeList = document.querySelector("#prizeList");
const resultModal = document.querySelector("#resultModal");
const resultTitle = document.querySelector("#resultTitle");
const resultNote = document.querySelector("#resultNote");
const closeResult = document.querySelector("#closeResult");
const connection = document.querySelector("#connection");
const connectionText = document.querySelector("#connectionText");

const TAU = Math.PI * 2;
const pointerAngle = -Math.PI / 2;
let rotation = 0;
let spinning = false;
let itemsReady = false;
let weightsReady = false;
let deletionLocked = false;
let trollMode = false;
let doubleMode = false;
let editingIndex = null;
let nextColorIndex = prizes.length;
let nextAddedPrizeId = 0;
let audioContext;
let isTicking = false;
let wheelState = { mode: "normal" };
let writeWheelConfigItems;
let writeWheelWeights;
let writeWheelConfigInitialized;
let wheelItemsInitialized = false;
let configSyncQueue = Promise.resolve();
let configSyncTimer = 0;
let itemSyncError = false;
let weightsSyncError = false;
let prizeWeights = createEqualWeights(prizes.length);
let wheelDrawFrame = 0;

window.addEventListener("resize", () => {
  reduceCanvasEffects = window.matchMedia("(max-width: 760px), (pointer: coarse)").matches;
});

// Add Firebase settings here to enable wheel state and item-list synchronization.
const firebaseConfig = {
  apiKey: "AIzaSyDQVCCFuWldGVOaGNx1Pag15hK8CGIT7f8",
  authDomain: "lucky-wheel-5478a.firebaseapp.com",
  databaseURL: "https://lucky-wheel-5478a-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "lucky-wheel-5478a",
  storageBucket: "lucky-wheel-5478a.firebasestorage.app",
  messagingSenderId: "18250777887",
  appId: "1:18250777887:web:f2039a7cfb549b2c4f5c2a",
  measurementId: "G-607DMG0221"
};

function resizeCanvas() {
  const bounds = canvas.getBoundingClientRect();
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const size = Math.max(1, Math.round(bounds.width * pixelRatio));
  if (canvas.width !== size || canvas.height !== size) {
    canvas.width = size;
    canvas.height = size;
  }
  drawWheel();
}

function drawWheel() {
  if (!context || !canvas.width) return;
  const size = canvas.width;
  const center = size / 2;
  const radius = center - size * 0.035;
  if (!prizes.length) {
    context.clearRect(0, 0, size, size);
    context.beginPath();
    context.arc(center, center, radius, 0, TAU);
    context.fillStyle = "#252a3b";
    context.fill();
    context.lineWidth = Math.max(4, size * 0.016);
    context.strokeStyle = "#fff8e6";
    context.stroke();
    context.fillStyle = "#a4a9bb";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = `700 ${Math.max(14, size * 0.035)}px system-ui, sans-serif`;
    context.fillText("เพิ่มบทลงโทษ", center, center - size * 0.025);
    context.fillText("เพื่อเริ่มวงล้อ", center, center + size * 0.025);
    return;
  }
  const arc = TAU / prizes.length;

  context.clearRect(0, 0, size, size);
  context.save();
  context.translate(center, center);
  context.rotate(rotation);

  prizes.forEach((prize, index) => {
    const start = pointerAngle + index * arc;
    const end = start + arc;
    context.beginPath();
    context.moveTo(0, 0);
    context.arc(0, 0, radius, start, end);
    context.closePath();
    context.fillStyle = prize.color;
    context.fill();
    context.lineWidth = Math.max(2, size * 0.006);
    context.strokeStyle = "rgba(255,255,255,.72)";
    context.stroke();

    const middle = start + arc / 2;
    context.save();
    context.rotate(middle);
    context.textAlign = "right";
    context.textBaseline = "middle";
    context.fillStyle = "#fff";
    context.shadowColor = "rgba(0,0,0,.18)";
    context.shadowBlur = reduceCanvasEffects ? 0 : size * 0.01;
    const labelSize = Math.max(12, size * 0.043 * Math.min(1, 18 / prize.label.length));
    context.font = `800 ${labelSize}px system-ui, sans-serif`;
    context.fillText(prize.label, radius * 0.82, 0, radius * 0.48);
    context.restore();
  });

  context.beginPath();
  context.arc(0, 0, radius, 0, TAU);
  context.lineWidth = Math.max(4, size * 0.016);
  context.strokeStyle = "#fff8e6";
  context.stroke();
  context.beginPath();
  context.arc(0, 0, size * 0.105, 0, TAU);
  context.fillStyle = "#fff8e6";
  context.shadowColor = "rgba(0,0,0,.22)";
  context.shadowBlur = reduceCanvasEffects ? 0 : size * 0.025;
  context.fill();
  context.beginPath();
  context.arc(0, 0, size * 0.069, 0, TAU);
  context.shadowBlur = 0;
  context.fillStyle = "#252a3b";
  context.fill();
  context.restore();
}

function createPrizeListItem(prize) {
  const item = document.createElement("li");
  item.dataset.prizeId = prize.id;
  const dot = document.createElement("span");
  dot.className = "prize-dot";
  dot.style.backgroundColor = prize.color;
  dot.setAttribute("aria-hidden", "true");
  const label = document.createElement("span");
  label.className = "prize-label";
  label.textContent = prize.label;
  const editButton = document.createElement("button");
  editButton.className = "item-action edit-button";
  editButton.type = "button";
  editButton.textContent = "✎";
  editButton.setAttribute("aria-label", `แก้ไขบทลงโทษ ${prize.label}`);
  editButton.dataset.action = "edit";
  const removeButton = document.createElement("button");
  removeButton.className = "item-action remove-button";
  removeButton.type = "button";
  removeButton.textContent = "×";
  removeButton.setAttribute("aria-label", `ลบบทลงโทษ ${prize.label}`);
  removeButton.dataset.action = "remove";
  item.append(dot, label, editButton, removeButton);
  return item;
}

function updatePrizeList() {
  const existingItems = new Map(
    Array.from(prizeList.querySelectorAll("li[data-prize-id]"), (item) => [item.dataset.prizeId, item]),
  );
  const items = prizes.map((prize) => {
    const item = existingItems.get(prize.id) ?? createPrizeListItem(prize);
    item.dataset.prizeId = prize.id;
    item.querySelector(".prize-dot").style.backgroundColor = prize.color;
    const label = item.querySelector(".prize-label");
    if (label.textContent !== prize.label) label.textContent = prize.label;
    item.querySelector(".edit-button").setAttribute("aria-label", `แก้ไขบทลงโทษ ${prize.label}`);
    item.querySelector(".remove-button").setAttribute("aria-label", `ลบบทลงโทษ ${prize.label}`);
    return item;
  });

  if (!items.length) {
    let empty = prizeList.querySelector(".list-empty");
    if (!empty) {
      empty = document.createElement("li");
      empty.className = "list-empty";
    }
    empty.textContent = itemsReady ? "ยังไม่มีบทลงโทษในวงล้อ" : "กำลังโหลดรายการบทลงโทษ...";
    items.push(empty);
  }

  items.forEach((item, index) => {
    const currentItem = prizeList.children[index];
    if (currentItem !== item) prizeList.insertBefore(item, currentItem ?? null);
  });
  while (prizeList.children.length > items.length) {
    prizeList.lastElementChild.remove();
  }
  syncControls();
}

function normalizeStoredPrizes(value) {
  if (value === null) return [];

  let entries;
  if (Array.isArray(value)) {
    entries = value;
  } else if (value && typeof value === "object") {
    const keyedEntries = Object.entries(value);
    if (keyedEntries.some(([key]) => !/^\d+$/.test(key))) {
      throw new TypeError("รายการบทลงโทษใน Firebase มีรูปแบบไม่ถูกต้อง");
    }
    keyedEntries.sort((left, right) => Number(left[0]) - Number(right[0]));
    if (keyedEntries.some(([key], index) => Number(key) !== index)) {
      throw new TypeError("ลำดับรายการบทลงโทษใน Firebase ไม่ต่อเนื่อง");
    }
    entries = keyedEntries.map(([, item]) => item);
  } else {
    throw new TypeError("รายการบทลงโทษใน Firebase มีรูปแบบไม่ถูกต้อง");
  }

  const legacyOccurrences = new Map();
  const restored = entries.map((entry, index) => {
    let id;
    let label;
    if (typeof entry === "string" && entry.trim()) {
      label = entry.trim();
      const occurrence = legacyOccurrences.get(label) ?? 0;
      legacyOccurrences.set(label, occurrence + 1);
      id = `legacy-${label}-${occurrence}`;
    } else if (entry && typeof entry.id === "string" && entry.id
      && typeof entry.label === "string" && entry.label.trim()) {
      id = entry.id;
      label = entry.label.trim();
    } else {
      throw new TypeError(`รายการบทลงโทษลำดับ ${index + 1} ใน Firebase ไม่ถูกต้อง`);
    }
    return { id, label, color: prizeColors[index % prizeColors.length] };
  });

  if (new Set(restored.map((prize) => prize.id)).size !== restored.length) {
    throw new TypeError("รายการบทลงโทษใน Firebase มี ID ซ้ำกัน");
  }
  return restored;
}

function replacePrizes(items) {
  prizes.splice(0, prizes.length, ...items);
  nextColorIndex = prizes.length;
  nextAddedPrizeId = prizes.reduce((nextId, prize) => {
    const match = /^added-(\d+)$/.exec(prize.id);
    return match ? Math.max(nextId, Number(match[1]) + 1) : nextId;
  }, 0);
}

function createEqualWeights(count) {
  if (!count) return [];
  const base = Math.floor(TOTAL_WEIGHT_UNITS / count);
  const remainder = TOTAL_WEIGHT_UNITS % count;
  return Array.from({ length: count }, (_, index) => (base + (index < remainder ? 1 : 0)) / 10);
}

function createWeightsPayload() {
  return prizes.map(({ id }, index) => ({ id, percent: prizeWeights[index] }));
}

function enqueueConfigSync(operation, scope) {
  configSyncQueue = configSyncQueue.then(operation).then(() => {
    const hadError = itemSyncError || weightsSyncError;
    if (scope === "items" || scope === "all") itemSyncError = false;
    if (scope === "weights" || scope === "all") weightsSyncError = false;
    if (hadError && !itemSyncError && !weightsSyncError) {
      connection.dataset.state = "connected";
      connectionText.textContent = "เชื่อมต่อ Firebase แล้ว";
      spinHint.textContent = "ซิงก์การตั้งค่าวงล้อกับ Firebase แล้ว";
    }
  }).catch((error) => {
    if (scope === "items" || scope === "all") itemSyncError = true;
    if (scope === "weights" || scope === "all") weightsSyncError = true;
    connection.dataset.state = "error";
    connectionText.textContent = "ซิงก์วงล้อไม่สำเร็จ";
    spinHint.textContent = `บันทึกการตั้งค่าวงล้อไม่สำเร็จ (${scope}): ${error.message}`;
  });
}

function syncWheelItems() {
  syncWheelConfiguration();
}

function syncWheelConfiguration() {
  if (!writeWheelConfigItems || !writeWheelWeights) return;
  window.clearTimeout(configSyncTimer);
  configSyncTimer = window.setTimeout(() => {
    configSyncTimer = 0;
    const items = prizes.map(({ id, label }) => ({ id, label }));
    const weights = createWeightsPayload();
    enqueueConfigSync(async () => {
      await writeWheelConfigItems(items);
      await writeWheelWeights(weights);
      if (writeWheelConfigInitialized) await writeWheelConfigInitialized();
    }, "all");
  }, 200);
}

function normalizePrizeWeights(value) {
  let entries;
  if (Array.isArray(value)) {
    entries = value;
  } else if (value && typeof value === "object") {
    const keyedEntries = Object.entries(value);
    if (keyedEntries.some(([key]) => !/^\d+$/.test(key))) return null;
    keyedEntries.sort((left, right) => Number(left[0]) - Number(right[0]));
    if (keyedEntries.some(([key], index) => Number(key) !== index)) return null;
    entries = keyedEntries.map(([, item]) => item);
  } else {
    return prizes.length === 0 && value === null ? [] : null;
  }

  if (entries.length !== prizes.length) return null;
  if (!entries.length) return [];
  const values = entries.map((entry, index) => (
    entry && typeof entry === "object"
      && entry.id === prizes[index].id
      && Number.isFinite(entry.percent)
      && entry.percent >= 0
      && entry.percent <= 100
      ? Math.round(entry.percent * 10)
      : null
  ));
  if (values.some((value) => value === null)
    || values.reduce((total, value) => total + value, 0) !== TOTAL_WEIGHT_UNITS) {
    return null;
  }
  return values.map((value) => value / 10);
}

function resetPrizeWeights() {
  prizeWeights = createEqualWeights(prizes.length);
}

function syncControls() {
  const remaining = Math.max(0, 2 - prizes.length);
  const dataReady = itemsReady && weightsReady;
  wheelButton.disabled = spinning || !dataReady || remaining > 0;
  entryInput.disabled = spinning || !dataReady;
  addButton.disabled = spinning || !dataReady;
  cancelEditButton.disabled = spinning || !dataReady;
  deleteAllButton.disabled = spinning || !dataReady || deletionLocked || prizes.length === 0;
  cancelEditButton.hidden = editingIndex === null;
  addButton.textContent = editingIndex === null ? "เพิ่ม" : "บันทึก";
  prizeList.querySelectorAll(".edit-button").forEach((button) => {
    button.disabled = spinning;
  });
  prizeList.querySelectorAll(".remove-button").forEach((button) => {
    button.disabled = spinning || deletionLocked;
  });
  if (!itemsReady) spinHint.textContent = "กำลังโหลดรายการจาก Firebase...";
  else if (!weightsReady) spinHint.textContent = "กำลังโหลดเรทจาก Firebase...";
  else if (remaining > 0) spinHint.textContent = `เพิ่มอีก ${remaining} บทก่อนหมุน`;
}

function scheduleWheelDraw() {
  if (wheelDrawFrame) return;
  wheelDrawFrame = requestAnimationFrame(() => {
    wheelDrawFrame = 0;
    drawWheel();
  });
}

function setWheelOnlyMode(enabled) {
  appRoot.classList.toggle("wheel-only", enabled);
  document.body.classList.toggle("wheel-only-mode", enabled);
  exitWheelModeButton.hidden = !enabled;
  if (enabled) wheelButton.focus();
  else fullscreenButton.focus();
}

async function enterWheelOnlyMode() {
  setWheelOnlyMode(true);
  if (typeof appRoot.requestFullscreen !== "function") return;

  try {
    await appRoot.requestFullscreen({ navigationUI: "hide" });
    exitWheelModeButton.removeAttribute("title");
  } catch (error) {
    exitWheelModeButton.title = `ใช้โหมดเต็มจอของหน้าเว็บแทน: ${error.message}`;
    exitWheelModeButton.setAttribute("aria-label", `ออกจากโหมดเต็มจอ — ${error.message}`);
  }
}

function leaveWheelOnlyMode() {
  if (!appRoot.classList.contains("wheel-only")) return;
  setWheelOnlyMode(false);
  if (document.fullscreenElement === appRoot) {
    document.exitFullscreen().catch((error) => {
      spinHint.textContent = `ออกจากเต็มจอระบบไม่สำเร็จ: ${error.message}`;
    });
  }
}

function addPrizes(labels) {
  labels.forEach((label) => {
    prizes.push({
      id: `added-${nextAddedPrizeId++}`,
      label,
      color: prizeColors[nextColorIndex % prizeColors.length],
    });
    nextColorIndex += 1;
  });
  resetPrizeWeights();
  updatePrizeList();
  scheduleWheelDraw();
  syncWheelConfiguration();
}

function lockDeletionBriefly() {
  deletionLocked = true;
  window.setTimeout(() => {
    deletionLocked = false;
    syncControls();
  }, 180);
}

function removePrize(index) {
  if (!itemsReady || !weightsReady || spinning || deletionLocked || !Number.isInteger(index)
    || index < 0 || index >= prizes.length) return;
  lockDeletionBriefly();
  if (wheelState.mode === "rigged" && Number.isInteger(wheelState.targetIndex)) {
    if (wheelState.targetIndex === index) {
      wheelState = { ...wheelState, mode: "normal", targetIndex: null, targetId: null };
    } else if (wheelState.targetIndex > index) {
      wheelState = { ...wheelState, targetIndex: wheelState.targetIndex - 1 };
    }
  }
  if (editingIndex === index) {
    cancelEditing();
  } else if (editingIndex !== null && index < editingIndex) {
    editingIndex -= 1;
  }
  prizes.splice(index, 1);
  resetPrizeWeights();
  updatePrizeList();
  scheduleWheelDraw();
  syncWheelConfiguration();
}

function deleteAllPrizes() {
  if (!itemsReady || !weightsReady || spinning || deletionLocked || prizes.length === 0) return;
  if (!window.confirm("ยืนยันลบบทลงโทษทั้งหมดใช่หรือไม่?")) return;

  lockDeletionBriefly();
  if (editingIndex !== null) cancelEditing();
  prizes.splice(0, prizes.length);
  wheelState = { ...wheelState, mode: "normal", targetIndex: null, targetId: null };
  resetPrizeWeights();
  updatePrizeList();
  scheduleWheelDraw();
  spinHint.textContent = "ลบบทลงโทษทั้งหมดแล้ว";
  syncWheelConfiguration();
}

function editPrize(index) {
  if (!itemsReady || !weightsReady || spinning || !Number.isInteger(index)
    || index < 0 || index >= prizes.length) return;
  editingIndex = index;
  entryInput.value = prizes[index].label;
  syncControls();
  spinHint.textContent = "แก้ไขข้อความแล้วกดบันทึก";
  entryInput.focus();
  entryInput.select();
}

function cancelEditing() {
  editingIndex = null;
  entryInput.value = "";
  syncControls();
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function playTick() {
  if (!audioContext || !isTicking || audioContext.state !== "running") return;
  const now = audioContext.currentTime;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(1150, now);
  oscillator.frequency.exponentialRampToValueAtTime(680, now + 0.025);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.055, now + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + 0.032);
}

function startTicking() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) audioContext = new AudioContextClass();
  }
  if (audioContext?.state === "suspended") audioContext.resume();
  isTicking = true;
}

function stopTicking() {
  isTicking = false;
}

function getTargetRotation(targetIndex, turns) {
  const arc = TAU / prizes.length;
  const targetOffset = randomBetween(-arc * 0.28, arc * 0.28);
  const targetCenter = pointerAngle + (targetIndex + 0.5) * arc + targetOffset;
  const normalizedDelta = ((pointerAngle - targetCenter - rotation) % TAU + TAU) % TAU;
  return rotation + turns * TAU + normalizedDelta;
}

function getNearestTargetRotation(targetIndex) {
  const arc = TAU / prizes.length;
  const targetOffset = randomBetween(-arc * 0.28, arc * 0.28);
  const targetCenter = pointerAngle + (targetIndex + 0.5) * arc + targetOffset;
  const delta = ((pointerAngle - targetCenter - rotation + Math.PI) % TAU + TAU) % TAU - Math.PI;
  return rotation + delta;
}

function animateTo(targetRotation, targetIndex, duration) {
  return new Promise((resolve) => {
    const startRotation = rotation;
    const distance = targetRotation - startRotation;
    const startTime = performance.now();
    let lastTick = -1;

    function frame(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - (1 - progress) ** 5;
      rotation = startRotation + distance * eased;
      drawWheel();

      const currentTick = Math.floor((rotation * prizes.length) / TAU);
      if (currentTick !== lastTick && progress < 0.985) {
        lastTick = currentTick;
        playTick();
      }

      if (progress < 1) {
        requestAnimationFrame(frame);
        return;
      }

      rotation = targetRotation;
      drawWheel();
      resolve(targetIndex);
    }

    requestAnimationFrame(frame);
  });
}

/**
 * Spin 5-7 full turns, then land at a slightly randomized point within targetIndex.
 * The wheel's zero-angle boundary begins at the fixed pointer at the top.
 */
async function spinToIndex(targetIndex) {
  if (!Number.isInteger(targetIndex) || targetIndex < 0 || targetIndex >= prizes.length) {
    throw new RangeError(`targetIndex must be between 0 and ${prizes.length - 1}`);
  }

  const turns = 5 + Math.floor(Math.random() * 3);
  const targetRotation = getTargetRotation(targetIndex, turns);

  await animateTo(targetRotation, targetIndex, randomBetween(3500, 4200));
}

async function spinWithFakeOut(targetIndex) {
  let decoyIndex = Math.floor(Math.random() * (prizes.length - 1));
  if (decoyIndex >= targetIndex) decoyIndex += 1;
  const firstTurns = 5 + Math.floor(Math.random() * 3);

  await animateTo(getTargetRotation(decoyIndex, firstTurns), decoyIndex, randomBetween(2800, 3400));
  await animateTo(getNearestTargetRotation(targetIndex), targetIndex, randomBetween(280, 380));
}

function showResult(index, shouldDouble) {
  resultTitle.textContent = prizes[index].label;
  resultNote.hidden = !shouldDouble;
  resultModal.hidden = false;
  closeResult.focus();
}

async function handleSpin() {
  if (!itemsReady || !weightsReady || spinning || prizes.length < 2) return;

  let targetIndex;
  if (wheelState.mode === "rigged") {
    targetIndex = wheelState.targetIndex;
    if (!Number.isInteger(targetIndex) || targetIndex < 0 || targetIndex >= prizes.length) {
      spinHint.textContent = "ค่า targetIndex จาก Firebase ไม่ถูกต้อง";
      return;
    }
  } else {
    const weightUnits = prizeWeights.map((weight) => Math.round(weight * 10));
    const total = weightUnits.reduce((sum, weight) => sum + weight, 0);
    let remaining = Math.random() * total;
    targetIndex = weightUnits.findIndex((weight) => {
      if (remaining < weight) return true;
      remaining -= weight;
      return false;
    });
    if (targetIndex === -1) targetIndex = Math.floor(Math.random() * prizes.length);
  }

  const useTrollMode = trollMode;
  const useDoubleMode = doubleMode;
  spinning = true;
  syncControls();
  spinHint.textContent = useTrollMode
    ? "โหมดกวนกำลังทำงาน — เกือบหยุดแล้วนะ..."
    : wheelState.mode === "rigged" ? "กำลังหมุนตามผลที่กำหนด" : "ลุ้นผลลัพธ์ไปพร้อมกัน...";
  startTicking();

  try {
    if (useTrollMode) await spinWithFakeOut(targetIndex);
    else await spinToIndex(targetIndex);
    showResult(targetIndex, useDoubleMode);
  } finally {
    stopTicking();
    spinning = false;
    syncControls();
    spinHint.textContent = trollMode
      ? "โหมดกวนเปิดอยู่ · กดวงล้อเพื่อหมุนอีกครั้ง"
      : "วงล้อพร้อมแล้ว กดที่วงล้อเพื่อหมุนอีกครั้ง";
  }
}

async function connectFirebase() {
  const isConfigured = Object.values(firebaseConfig).every((value) => value.trim());
  if (!isConfigured) {
    replacePrizes(createInitialPrizes());
    resetPrizeWeights();
    itemsReady = true;
    weightsReady = true;
    updatePrizeList();
    scheduleWheelDraw();
    return;
  }

  try {
    const [{ initializeApp }, { getDatabase, ref, onValue, set, get }] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js"),
    ]);
    const app = initializeApp(firebaseConfig);
    const database = getDatabase(app);
    const itemsRef = ref(database, "wheelConfig/items");
    const itemsInitializedRef = ref(database, "wheelConfig/itemsInitialized");
    writeWheelConfigItems = (items) => set(ref(database, "wheelConfig/items"), items);
    writeWheelWeights = (weights) => set(ref(database, "wheelConfig/weights"), weights);
    writeWheelConfigInitialized = async () => {
      if (wheelItemsInitialized) return;
      await set(itemsInitializedRef, true);
      wheelItemsInitialized = true;
    };

    const [itemsSnapshot, initializedSnapshot] = await Promise.all([
      get(itemsRef),
      get(itemsInitializedRef),
    ]);
    const hasSavedItemState = initializedSnapshot.val() === true || itemsSnapshot.exists();
    if (hasSavedItemState) {
      replacePrizes(normalizeStoredPrizes(itemsSnapshot.val()));
      if (initializedSnapshot.val() === true) wheelItemsInitialized = true;
      else await writeWheelConfigInitialized();
    } else {
      replacePrizes(createInitialPrizes());
      resetPrizeWeights();
      await writeWheelConfigItems(prizes.map(({ id, label }) => ({ id, label })));
      await writeWheelWeights(createWeightsPayload());
      await writeWheelConfigInitialized();
      weightsReady = true;
    }

    resetPrizeWeights();
    itemsReady = true;
    updatePrizeList();
    scheduleWheelDraw();

    onValue(ref(database, "wheelState"), (snapshot) => {
      const value = snapshot.val();
      if (value === null || typeof value !== "object" || Array.isArray(value)) {
        wheelState = { mode: "normal" };
        trollMode = false;
        doubleMode = false;
        spinHint.textContent = "สถานะ Firebase ไม่ถูกต้อง — ใช้การสุ่มปกติ";
        return;
      }

      trollMode = value.trollMode === true;
      doubleMode = value.doubleMode === true;

      if (value.mode !== "rigged" && value.mode !== "normal") {
        wheelState = { ...value, mode: "normal" };
        spinHint.textContent = "โหมดใน Firebase ไม่ถูกต้อง — ใช้การสุ่มปกติ";
        return;
      }

      if (value.mode === "rigged" && typeof value.targetId === "string") {
        const targetIndex = prizes.findIndex((prize) => prize.id === value.targetId);
        if (targetIndex === -1) {
          wheelState = { ...value, mode: "normal" };
          spinHint.textContent = "ช่องที่ล็อกไม่มีในรายการปัจจุบัน — ใช้การสุ่มปกติ";
          return;
        }
        wheelState = { ...value, targetIndex };
      } else {
        wheelState = value;
      }

      spinHint.textContent = value.mode === "rigged" ? "เชื่อมต่อแล้ว · โหมดกำหนดผลลัพธ์" : "เชื่อมต่อแล้ว · โหมดสุ่มปกติ";
    }, (error) => {
      connection.dataset.state = "error";
      connectionText.textContent = "เชื่อมต่อ Firebase ไม่สำเร็จ";
      spinHint.textContent = `อ่าน wheelState ไม่สำเร็จ: ${error.message}`;
    });

    onValue(ref(database, "wheelConfig/weights"), (snapshot) => {
      const weights = normalizePrizeWeights(snapshot.val());
      if (weights) {
        prizeWeights = weights;
        weightsReady = true;
        syncControls();
        return;
      }

      resetPrizeWeights();
      if (writeWheelWeights) {
        enqueueConfigSync(() => writeWheelWeights(createWeightsPayload()), "weights");
      }
      weightsReady = true;
      syncControls();
    }, (error) => {
      weightsReady = true;
      syncControls();
      connection.dataset.state = "error";
      connectionText.textContent = "อ่านเรทวงล้อไม่สำเร็จ";
      spinHint.textContent = `อ่าน wheelConfig/weights ไม่สำเร็จ: ${error.message}`;
    });

    connection.dataset.state = "connected";
    connectionText.textContent = "เชื่อมต่อ Firebase แล้ว";
  } catch (error) {
    itemsReady = true;
    weightsReady = true;
    updatePrizeList();
    scheduleWheelDraw();
    connection.dataset.state = "error";
    connectionText.textContent = "เชื่อมต่อ Firebase ไม่สำเร็จ";
    spinHint.textContent = `ตั้งค่า Firebase ไม่สำเร็จ: ${error.message}`;
  }
}

entryForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!itemsReady || !weightsReady) return;
  const labels = entryInput.value.split(/[\r\n,]+/).map((label) => label.trim()).filter(Boolean);
  if (!labels.length) {
    spinHint.textContent = "กรุณาพิมพ์บทลงโทษอย่างน้อย 1 บรรทัด";
    entryInput.focus();
    return;
  }

  if (editingIndex !== null) {
    if (labels.length !== 1) {
      spinHint.textContent = "โหมดแก้ไขรับได้ครั้งละ 1 บรรทัด";
      entryInput.focus();
      return;
    }

    if (!prizes[editingIndex]) {
      cancelEditing();
      spinHint.textContent = "ไม่พบบทลงโทษที่กำลังแก้ไข";
      return;
    }

    prizes[editingIndex].label = labels[0];
    editingIndex = null;
    entryInput.value = "";
    updatePrizeList();
    scheduleWheelDraw();
    syncWheelItems();
    entryInput.focus();
    spinHint.textContent = "บันทึกการแก้ไขแล้ว";
    return;
  }

  addPrizes(labels);
  entryInput.value = "";
  entryInput.focus();
  spinHint.textContent = labels.length === 1
    ? `เพิ่ม "${labels[0]}" ลงในวงล้อแล้ว`
    : `เพิ่มบทลงโทษ ${labels.length} รายการลงในวงล้อแล้ว`;
});
deleteAllButton.addEventListener("click", deleteAllPrizes);
prizeList.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest("button[data-action]");
  if (!button || !prizeList.contains(button)) return;
  const index = prizes.findIndex((prize) => prize.id === button.closest("li")?.dataset.prizeId);
  if (index === -1) return;
  if (button.dataset.action === "edit") editPrize(index);
  else if (button.dataset.action === "remove") removePrize(index);
});
cancelEditButton.addEventListener("click", cancelEditing);
wheelButton.addEventListener("click", handleSpin);
fullscreenButton.addEventListener("click", enterWheelOnlyMode);
exitWheelModeButton.addEventListener("click", leaveWheelOnlyMode);
closeResult.addEventListener("click", () => { resultModal.hidden = true; wheelButton.focus(); });
resultModal.addEventListener("click", (event) => {
  if (event.target === resultModal) {
    resultModal.hidden = true;
    wheelButton.focus();
  }
});
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !resultModal.hidden) {
    resultModal.hidden = true;
    wheelButton.focus();
    return;
  }
  if (event.key === "Escape" && appRoot.classList.contains("wheel-only")) leaveWheelOnlyMode();
});
document.addEventListener("fullscreenchange", () => {
  if (document.fullscreenElement !== appRoot && appRoot.classList.contains("wheel-only")) {
    setWheelOnlyMode(false);
  }
});

updatePrizeList();
new ResizeObserver(resizeCanvas).observe(canvas);
connectFirebase();
