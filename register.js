import { loadEvents, siteUrl, yen } from "./events.js";
import { downloadReceipt } from "./receipt-image.js";

const byId = (id) => document.getElementById(id);
const status = byId("load-status");

try {
  const eventId = new URLSearchParams(location.search).get("event");
  const events = await loadEvents();
  const event = events.find(({ id }) => id === eventId);
  if (event) {
    startRegister(event);
    status.hidden = true;
    byId("register-content").hidden = false;
  } else {
    status.textContent = "イベントが見つかりませんでした。まとめページから選び直してください。";
  }
} catch {
  status.textContent = "グッズ情報を読み込めませんでした。ページを再読み込みしてください。";
}

function loadQuantities(storageKey, event) {
  let saved = {};
  try {
    const local = localStorage.getItem(storageKey);
    const legacy = event.legacyStorageKey ? localStorage.getItem(event.legacyStorageKey) : null;
    saved = JSON.parse(local ?? legacy) || {};
  } catch {
    // 保存データの読み込みに失敗しても、その場で数量を入力できる。
  }
  return Object.fromEntries(event.products.map(({ id, maxQty }) => {
    const value = Number.parseInt(saved[id], 10);
    const quantity = Number.isSafeInteger(value) && value > 0 ? value : 0;
    return [id, Math.min(maxQty ?? Infinity, quantity)];
  }));
}

function startRegister(event) {
  const storageKey = `maaya-goods:${event.id}`;
  const quantities = loadQuantities(storageKey, event);
  const header = byId("header-image");
  const productList = byId("product-list");
  const productTemplate = byId("product-template").content.firstElementChild;
  const receiptList = byId("receipt-items");
  const receiptTemplate = byId("receipt-item-template").content.firstElementChild;
  const notice = byId("notice");
  const bonus = event.bonus;

  document.body.dataset.theme = event.theme;
  document.title = `${event.title} グッズレジ｜内田真礼グッズレジまとめ`;
  header.src = siteUrl(event.image);
  byId("event-date").dateTime = event.date;
  byId("event-date").textContent = event.dateLabel;
  byId("event-title").textContent = event.title;
  byId("event-detail").textContent = event.detail;
  if (event.source) {
    byId("source-link").href = event.source;
    byId("source").hidden = false;
  }
  if (bonus) {
    byId("bonus-name").textContent = bonus.name;
    byId("bonus-rule").textContent = `${yen(bonus.step)}ごとに1個（最大${bonus.max}個）`;
    byId("bonus").hidden = false;
  }

  const renderProducts = event.products.map((product) => {
    const card = productTemplate.cloneNode(true);
    const note = card.querySelector(".product-note");
    const quantity = card.querySelector(".quantity");
    const subtotal = card.querySelector(".subtotal");
    const decrease = card.querySelector(".decrease");
    const increase = card.querySelector(".increase");

    card.querySelector(".product-name").textContent = product.name;
    card.querySelector(".unit-price").textContent = yen(product.price);
    const notes = [product.note, product.maxQty && `${product.maxQty}点まで`].filter(Boolean);
    note.textContent = notes.join(" · ");
    note.hidden = notes.length === 0;
    card.querySelector(".quantity-control").setAttribute("aria-label", `${product.name}の数量`);
    decrease.setAttribute("aria-label", `${product.name}を1個減らす`);
    increase.setAttribute("aria-label", `${product.name}を1個増やす`);
    decrease.addEventListener("click", () => changeQuantity(-1));
    increase.addEventListener("click", () => changeQuantity(1));
    productList.append(card);

    function render() {
      const value = quantities[product.id];
      quantity.textContent = value;
      subtotal.textContent = value > 0 ? `小計 ${yen(product.price * value)}` : "";
      card.classList.toggle("is-selected", value > 0);
      decrease.setAttribute("aria-disabled", String(value === 0));
      increase.setAttribute("aria-disabled", String(value === product.maxQty));
    }

    function changeQuantity(delta) {
      const next = quantities[product.id] + delta;
      if (next < 0 || next > (product.maxQty ?? Infinity)) return;
      quantities[product.id] = next;
      notice.textContent = "";
      render();
      updateReceipt();
      saveQuantities();
    }

    render();
    return render;
  });

  let receipt;
  updateReceipt();

  byId("reset").addEventListener("click", () => {
    if (!receipt.rows.length || !window.confirm("数量をすべて0に戻しますか？")) return;
    for (const product of event.products) quantities[product.id] = 0;
    renderProducts.forEach((render) => render());
    updateReceipt();
    saveQuantities();
    notice.textContent = "数量をリセットしました。";
  });

  const save = byId("save-image");
  save.addEventListener("click", async () => {
    if (!receipt.rows.length) {
      notice.textContent = "商品を選んでから画像を保存してください。";
      return;
    }
    save.disabled = true;
    notice.textContent = "画像を作成中…";
    try {
      await downloadReceipt(event, header, receipt);
      notice.textContent = "購入リストの画像を作成しました。";
    } catch {
      notice.textContent = "画像を保存できませんでした。もう一度お試しください。";
    } finally {
      save.disabled = false;
    }
  });

  function saveQuantities() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(quantities));
    } catch {
      // ストレージが使えない環境でも計算を続ける。
    }
  }

  function updateReceipt() {
    const rows = event.products.filter(({ id }) => quantities[id] > 0).map((product) => ({
      ...product,
      quantity: quantities[product.id],
      subtotal: product.price * quantities[product.id]
    }));
    const total = rows.reduce((sum, row) => sum + row.subtotal, 0);
    const bonusQuantity = bonus ? Math.min(Math.floor(total / bonus.step), bonus.max) : 0;
    receipt = { rows, total, bonusQuantity };

    receiptList.replaceChildren(...rows.map((row) => {
      const item = receiptTemplate.cloneNode(true);
      item.querySelector(".receipt-name").textContent = row.name;
      item.querySelector(".receipt-detail").textContent = `${yen(row.price)} × ${row.quantity}`;
      item.querySelector(".receipt-price").textContent = yen(row.subtotal);
      return item;
    }));
    byId("empty-receipt").hidden = rows.length > 0;
    byId("sticky-total").textContent = yen(total);
    byId("receipt-total").textContent = yen(total);
    if (bonus) byId("bonus-quantity").textContent = `${bonusQuantity}個`;
  }
}
