import { loadEvents, siteUrl } from "./events.js";

const list = document.querySelector("#event-list");
const template = document.querySelector("#event-card");
const status = document.querySelector("#load-status");

try {
  const events = await loadEvents();
  events.sort((left, right) => right.date.localeCompare(left.date));

  for (const event of events) {
    const card = template.content.firstElementChild.cloneNode(true);
    const link = siteUrl("register.html");
    link.searchParams.set("event", event.id);
    card.dataset.theme = event.theme;
    card.querySelector("a").href = link;
    card.querySelector("img").src = siteUrl(event.image);
    const date = card.querySelector("time");
    date.dateTime = event.date;
    date.textContent = event.dateLabel;
    card.querySelector("h3").textContent = event.title;
    card.querySelector(".event-detail").textContent = event.detail;
    list.append(card);
  }

  status.hidden = events.length > 0;
  status.textContent = "イベントはまだありません。";
} catch {
  status.textContent = "イベントを読み込めませんでした。ページを再読み込みしてください。";
}
