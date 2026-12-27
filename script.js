const menuLink = document.querySelector(".menu-link");
const reservationHeading = document.querySelector("#reservation");

menuLink.addEventListener("click", (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

  // 기본 링크로 이동한 뒤 키보드 초점을 예약 제목에 맞춥니다.
  requestAnimationFrame(() => reservationHeading.focus({ preventScroll: true }));
});

const photoDialog = document.querySelector(".photo-dialog");
const largePhoto = photoDialog.querySelector(".photo-large");
const photoTitle = photoDialog.querySelector("#photo-title");
const photoPrice = photoDialog.querySelector("#photo-price");

document.querySelectorAll(".menu-photo").forEach((button) => {
  button.addEventListener("click", () => {
    const card = button.closest(".menu-card");
    const thumbnail = button.querySelector("img");

    largePhoto.src = thumbnail.src;
    largePhoto.alt = thumbnail.alt;
    photoTitle.textContent = card.querySelector(".menu-name").textContent;
    photoPrice.textContent = card.querySelector("dd").textContent;
    photoDialog.showModal();
  });
});

photoDialog.addEventListener("click", (event) => {
  if (event.target === photoDialog) photoDialog.close();
});

const reservationForm = document.querySelector("#reservation-form");
const reservationList = document.querySelector("#reservation-list");
const reservationStatus = document.querySelector("#reservation-status");
const reservationCount = document.querySelector("#reservation-count");
const reservationEmpty = document.querySelector("#reservation-empty");
const { nickname, menu, quantity, pickupTime } = reservationForm.elements;
const menuNames = Array.from(document.querySelectorAll(".menu-name"), (item) => item.textContent);
const reservationKey = "roastery-gangneung.reservation-memos";

menuNames.forEach((name) => menu.add(new Option(name, name)));

let editingId = null;
const saveButton = reservationForm.querySelector(".reservation-save");

function readReservations() {
  const reservations = JSON.parse(localStorage.getItem(reservationKey) ?? "[]");
  // 기존 메모는 처음 변경할 때 식별자를 함께 저장합니다.
  return reservations.map((memo, index) => ({ ...memo, id: memo.id ?? `legacy-${index}` }));
}

function saveReservations(reservations) {
  localStorage.setItem(reservationKey, JSON.stringify(reservations));
  renderReservations(reservations);
}

function renderReservations(reservations) {
  reservationCount.textContent = `예약 ${reservations.length}건`;
  reservationCount.hidden = false;
  reservationEmpty.hidden = reservations.length > 0;
  reservationList.replaceChildren(...reservations.map((memo) => {
    const item = document.createElement("li");
    const summary = document.createElement("p");
    summary.textContent = `${memo.menu} · ${memo.quantity}개 · 찾을 시간 ${memo.pickupTime || "미정"}`;

    const actions = document.createElement("div");
    actions.className = "reservation-actions";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.textContent = "고치기";
    edit.addEventListener("click", () => editReservation(memo));

    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "지우기";
    remove.addEventListener("click", () => deleteReservation(memo.id));

    actions.append(edit, remove);
    item.append(summary, actions);
    return item;
  }));
}

function resetReservationForm() {
  editingId = null;
  reservationForm.reset();
  saveButton.textContent = "저장";
  for (const field of [nickname, menu, quantity, pickupTime]) showFieldError(field, "");
}

function editReservation(memo) {
  resetReservationForm();
  editingId = memo.id;
  nickname.value = memo.nickname;
  menu.value = memo.menu;
  quantity.value = memo.quantity;
  pickupTime.value = memo.pickupTime;
  saveButton.textContent = "수정 저장";
  reservationStatus.textContent = "예약 메모를 수정하고 있어요.";
  nickname.focus();
}

function deleteReservation(id) {
  if (!window.confirm("정말 지울까요?")) return;

  try {
    const reservations = readReservations();
    const position = reservations.findIndex((memo) => memo.id === id);
    if (position === -1) {
      renderReservations(reservations);
      reservationStatus.textContent = "이미 지워진 메모예요.";
      return;
    }

    reservations.splice(position, 1);
    saveReservations(reservations);
    if (editingId === id) resetReservationForm();
    reservationStatus.textContent = "예약 메모를 지웠어요.";
    const nextRow = reservationList.children[Math.min(position, reservations.length - 1)];
    (nextRow?.querySelector("button") ?? saveButton).focus();
  } catch {
    reservationStatus.textContent = "메모를 지울 수 없어요. 브라우저의 저장 설정을 확인해 주세요.";
  }
}

function showFieldError(field, message) {
  const error = document.getElementById(field.getAttribute("aria-describedby"));
  error.textContent = message;
  error.hidden = !message;
  if (message) field.setAttribute("aria-invalid", "true");
  else field.removeAttribute("aria-invalid");
}

for (const field of [nickname, menu, quantity, pickupTime]) {
  field.addEventListener("input", () => showFieldError(field, ""));
}

reservationForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (saveButton.disabled) return;
  reservationStatus.textContent = "";

  const name = nickname.value.trim();
  const count = quantity.valueAsNumber;
  const errors = [
    [nickname, !name ? "별명을 입력해 주세요." :
      Array.from(name).length > 20 ? "별명은 20자까지 입력할 수 있어요." : ""],
    [menu, menuNames.includes(menu.value) ? "" : "메뉴를 선택해 주세요."],
    [quantity, !quantity.value && !quantity.validity.badInput ? "개수를 입력해 주세요." :
      !Number.isInteger(count) || count < 1 || count > 10 ? "개수는 1~10 사이의 정수로 입력해 주세요." : ""],
    [pickupTime, pickupTime.validity.valid ? "" : "찾을 시간을 확인해 주세요."]
  ];

  errors.forEach(([field, message]) => showFieldError(field, message));
  const firstError = errors.find(([, message]) => message);
  if (firstError) {
    firstError[0].focus();
    return;
  }

  saveButton.disabled = true;
  const isEditing = editingId !== null;
  try {
    const reservations = readReservations();
    const memo = { nickname: name, menu: menu.value, quantity: count, pickupTime: pickupTime.value };
    if (isEditing) {
      const position = reservations.findIndex(({ id }) => id === editingId);
      if (position === -1) {
        resetReservationForm();
        renderReservations(reservations);
        reservationStatus.textContent = "이미 지워진 메모예요.";
        return;
      }
      const [previous] = reservations.splice(position, 1);
      reservations.unshift({ ...previous, ...memo });
    } else {
      reservations.unshift({ ...memo, id: crypto.randomUUID() });
    }
    saveReservations(reservations);
  } catch {
    reservationStatus.textContent = "저장하지 못했어요. 다시 눌러 주세요";
    return;
  } finally {
    // 연속 탭을 무시하고, 저장에 실패해도 잠시 뒤 다시 시도할 수 있게 합니다.
    setTimeout(() => { saveButton.disabled = false; }, 250);
  }

  resetReservationForm();
  reservationStatus.textContent = isEditing ? "수정한 메모를 저장했어요." : "예약 메모를 저장했어요.";
});

try {
  renderReservations(readReservations());
} catch {
  reservationStatus.textContent = "저장된 메모를 불러올 수 없어요.";
}

