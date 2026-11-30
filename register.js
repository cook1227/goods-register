import { loadEvents, siteUrl, yen } from "./events.js";
import { downloadReceipt } from "./receipt-image.js";

const byId = (id) => document.getElementById(id);
const loadStatus = byId("loadStatus");

try {
  const eventId = new URLSearchParams(location.search).get("event");
  const events = await loadEvents();
  const event = events.find(({ id }) => id === eventId);

  if (event) {
    startRegister(event);
    byId("registerPage").hidden = false;
  } else {
    showError("イベントが見つかりませんでした。");
  }
} catch {
  showError("グッズ情報を読み込めませんでした。ページを再読み込みしてください。");
}

function showError(message) {
  loadStatus.textContent = message;
  loadStatus.hidden = false;
}

function loadQuantities(storageKey, event) {
  let saved = {};
  try {
    const legacy = event.legacyStorageKey ? localStorage.getItem(event.legacyStorageKey) : null;
    saved = JSON.parse(localStorage.getItem(storageKey) ?? legacy) || {};
  } catch {
    // ストレージを使えない環境でも、その場で数量を入力できる。
  }

  return Object.fromEntries(event.products.map(({ id, maxQty }) => {
    const value = Number.parseInt(saved[id], 10);
    const quantity = Number.isSafeInteger(value) && value > 0 ? value : 0;
    return [id, Math.min(maxQty ?? Infinity, quantity)];
  }));
}

function startRegister(event) {
  const storageKey = "maaya-goods:" + event.id;
  const quantities = loadQuantities(storageKey, event);
  const header = byId("headerImage");
  const productList = byId("productList");
  const productTemplate = byId("productTemplate").content.firstElementChild;
  const receiptList = byId("receiptItems");
  const receiptTemplate = byId("receiptRowTemplate").content.firstElementChild;
  const notice = byId("notice");
  const title = event.title[0].toUpperCase() + event.title.slice(1);

  document.body.dataset.theme = event.theme;
  document.title = title + " Goods";
  document.querySelector('meta[name="theme-color"]').content =
    getComputedStyle(document.body).getPropertyValue("--hero-background").trim();
  header.src = siteUrl(event.image);
  header.alt = title + " " + event.detail;
  byId("receiptEvent").textContent = event.title;
  byId("footerEvent").textContent = title;

  const products = event.products.map((product) => ({
    ...product,
    name: product.note ? product.name + "（" + product.note + "）" : product.name
  }));
  const renderProducts = products.map((product) => {
    const card = productTemplate.cloneNode(true);
    const quantity = card.querySelector(".qty");
    const subtotal = card.querySelector(".subtotal");
    const decrease = card.querySelector(".minus");
    const increase = card.querySelector(".plus");

    card.querySelector(".product-name").textContent = product.name;
    card.querySelector(".unit-price").textContent = yen(product.price);
    card.querySelector(".qty-control").setAttribute("aria-label", product.name + "の数量");
    decrease.setAttribute("aria-label", product.name + "を1個減らす");
    increase.setAttribute("aria-label", product.name + "を1個増やす");
    decrease.addEventListener("click", () => changeQuantity(-1));
    increase.addEventListener("click", () => changeQuantity(1));
    productList.append(card);

    function render() {
      const value = quantities[product.id];
      quantity.textContent = value;
      subtotal.textContent = "小計 " + yen(product.price * value);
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

  byId("resetButton").addEventListener("click", () => {
    if (!receipt.rows.length || !window.confirm("数量をすべて0に戻しますか？")) return;

    for (const product of products) quantities[product.id] = 0;
    renderProducts.forEach((render) => render());
    updateReceipt();
    saveQuantities();
    notice.textContent = "数量をリセットしました。";
  });

  byId("scrollTopButton").addEventListener("click", () => {
    document.querySelector(".intro").scrollIntoView({ block: "start" });
  });

  const save = byId("saveImageButton");
  const saveText = save.textContent.trim();
  save.addEventListener("click", async () => {
    if (!receipt.rows.length) {
      notice.textContent = "商品を1つ以上選んでから画像保存してください。";
      return;
    }

    save.disabled = true;
    save.textContent = "画像を作成中…";
    notice.textContent = "";
    try {
      await downloadReceipt(event, header, receipt);
      notice.textContent = "購入リストをPNG画像で保存しました。";
    } catch {
      notice.textContent = "画像保存に失敗しました。ブラウザのスクリーンショット機能をご利用ください。";
    } finally {
      save.disabled = false;
      save.textContent = saveText;
    }
  });

  function saveQuantities() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(quantities));
    } catch {
      // ストレージを使えない環境でも計算を続ける。
    }
  }

  function updateReceipt() {
    const rows = products.filter(({ id }) => quantities[id] > 0).map((product) => ({
      ...product,
      quantity: quantities[product.id],
      subtotal: product.price * quantities[product.id]
    }));
    const total = rows.reduce((sum, row) => sum + row.subtotal, 0);
    receipt = { rows, total };

    if (rows.length === 0) {
      const empty = document.createElement("div");
      empty.className = "receipt-empty";
      empty.textContent = "まだ商品が選ばれていません";
      receiptList.replaceChildren(empty);
    } else {
      receiptList.replaceChildren(...rows.map((row) => {
        const item = receiptTemplate.cloneNode(true);
        item.querySelector(".receipt-row-name").textContent = row.name;
        item.querySelector(".receipt-row-detail").textContent = yen(row.price) + " × " + row.quantity;
        item.querySelector(".receipt-row-price").textContent = yen(row.subtotal);
        return item;
      }));
    }

    byId("stickyTotal").textContent = yen(total);
    byId("receiptTotal").textContent = yen(total);
  }
}