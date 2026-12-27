import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";
import { firebaseConfig } from "./firebase-config.js";
import { mkdir, writeFile, rm, readFile } from "node:fs/promises";
import path from "node:path";

const SITE_URL = "https://tohkatsubrass.github.io/Tohkatsu-Brass/";
const INDEX_FILE = path.resolve("index.html");

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[char]));

const toDate = value => {
  if (!value) return "";
  if (typeof value.toDate === "function") return value.toDate().toISOString().slice(0, 10);
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
};

// index.html の実際のCSS・ヘッダー・フッターを再利用し、デザインの二重管理を避ける。
const indexHtml = await readFile(INDEX_FILE, "utf8");
const styleBlocks = [...indexHtml.matchAll(/<style\b[^>]*>[\s\S]*?<\/style>/gi)]
  .map(match => match[0]);
const headerMatch = indexHtml.match(/<header\b[\s\S]*?<\/header>/i);
const footerMatch = indexHtml.match(/<footer\b[\s\S]*?<\/footer>/i);

if (!styleBlocks.length || !headerMatch || !footerMatch) {
  throw new Error("index.html からCSS・ヘッダー・フッターを取得できません。記事ページの生成を中止しました。");
}

// 記事ページは /articles/{id}/ にあるため、ルート直下のフォントへの相対パスを補正。
const sharedStyles = styleBlocks.join("\n").replace(
  /url\((['"]?)([^)'\"]+\.(?:ttf|otf|woff2?))\1\)/gi,
  (whole, quote, file) => `url(${quote}../../${file}${quote})`
);

const makeSiteShell = (markup) => markup
  .replace(/href="#([^\"]*)"/g, (_, hash) => `href="${SITE_URL}#${hash}"`)
  .replace(/href="#([^']*)"/g, (_, hash) => `href='${SITE_URL}#${hash}'`);

const header = makeSiteShell(headerMatch[0]);
const footer = makeSiteShell(footerMatch[0]);

function makeConcertFact(type, label, value) {
  if (!value) return "";
  const icon = type === "date"
    ? `<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="19"></circle><path d="M24 12v13l11 7"></path></svg>`
    : `<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M24 46C18.5 39.5 7 27.5 7 18A17 17 0 1 1 41 18C41 27.5 29.5 39.5 24 46Z"></path><circle cx="24" cy="18" r="5"></circle></svg>`;
  return `<span class="tb-concert-fact">${icon}<span class="tb-concert-fact-label">${escapeHtml(label)}</span><span>${escapeHtml(value)}</span></span>`;
}

const snapshot = await getDocs(collection(db, "posts"));
const posts = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));

const articlesRoot = path.resolve("articles");
await rm(articlesRoot, { recursive: true, force: true });
await mkdir(articlesRoot, { recursive: true });

const urls = [{
  loc: SITE_URL,
  lastmod: new Date().toISOString().slice(0, 10)
}];

for (const post of posts) {
  if (!post.id) continue;

  const folder = path.join(articlesRoot, post.id);
  await mkdir(folder, { recursive: true });

  const title = post.title || "お知らせ";
  const categories = Array.isArray(post.categories)
    ? post.categories
    : (post.category ? [post.category] : []);
  const date = post.date || "";
  const body = post.body || "";
  const description = String(body).replace(/\s+/g, " ").slice(0, 150);
  const canonical = `${SITE_URL}articles/${encodeURIComponent(post.id)}/`;

  const isConcert = categories.includes("演奏会情報");
  const concertFacts = isConcert
    ? [
        makeConcertFact("date", "開催日", post.eventDate ? post.eventDate.replaceAll("-", ".") : ""),
        makeConcertFact("place", "会場", post.eventLocation || "")
      ].filter(Boolean).join("")
    : "";

  const breadcrumb = `
    <div class="breadcrumb" aria-label="パンくずリスト">
      <a href="${SITE_URL}#home">ホーム</a>
      <span aria-hidden="true">›</span>
      <a href="${SITE_URL}#all-news">お知らせ</a>
      <span aria-hidden="true">›</span>
      <span class="current">${escapeHtml(title)}</span>
    </div>`;

  const page = `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeHtml(title)} | TOHKATSU BRASS</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${escapeHtml(canonical)}">
  ${sharedStyles}
  <style>
    /* admin.js が index.html 上で追加する演奏会情報の表示スタイルと同じ設定 */
    .tb-concert-facts{display:flex;align-items:center;gap:22px;flex-wrap:wrap;margin:8px 0 2px;color:#1b3039}
    .tb-concert-fact{display:inline-flex;align-items:center;gap:9px;font-size:clamp(14px,2vw,18px);font-weight:600;letter-spacing:.02em;vertical-align:middle;line-height:1.2;overflow:visible}
    .tb-concert-fact svg{display:block;width:.65em;height:.65em;min-width:.65em;min-height:.65em;max-width:.65em;max-height:.65em;flex:0 0 .65em;overflow:visible;color:#1b3039;align-self:center}
    .tb-concert-fact-label{color:#a27b52;font-size:.72em;font-weight:700;letter-spacing:.08em;margin-right:2px}
    .article-site-menu{display:none}
    .article-site-menu.is-open{display:flex}
    @media(max-width:680px){.tb-concert-facts{gap:12px}}
  </style>
</head>
<body>
  ${header}
  <main class="wrap">
    ${breadcrumb}
    <article class="detail-page page-view">
      <div class="eyebrow">INFORMATION</div>
      <time>${escapeHtml(date)}${categories.length ? `　${escapeHtml(categories.join("・"))}` : ""}</time>
      <h1>${escapeHtml(title)}</h1>
      ${concertFacts ? `<div class="tb-concert-facts">${concertFacts}</div>` : ""}
      <div class="detail-body" style="white-space:pre-wrap;overflow-wrap:anywhere">${escapeHtml(body)}</div>
      <a class="back-link" href="${SITE_URL}#all-news">← お知らせ一覧に戻る</a>
    </article>
  </main>
  ${footer}
  <script>
    const menuButton = document.querySelector('.menu-toggle');
    const menu = document.querySelector('.site-menu');
    if (menuButton && menu) {
      menuButton.addEventListener('click', () => {
        const open = menuButton.getAttribute('aria-expanded') !== 'true';
        menuButton.setAttribute('aria-expanded', String(open));
        menuButton.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
        menu.classList.toggle('is-open', open);
        menu.setAttribute('aria-hidden', String(!open));
      });
      menu.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
        menuButton.setAttribute('aria-expanded', 'false');
        menuButton.setAttribute('aria-label', 'メニューを開く');
        menu.classList.remove('is-open');
        menu.setAttribute('aria-hidden', 'true');
      }));
    }
  </script>
</body>
</html>`;

  await writeFile(path.join(folder, "index.html"), page, "utf8");
  const lastmod = toDate(post.updatedAt) || toDate(post.createdAt) || date;
  urls.push({ loc: canonical, lastmod });
}

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(item => `  <url>
    <loc>${escapeHtml(item.loc)}</loc>${item.lastmod ? `
    <lastmod>${escapeHtml(item.lastmod)}</lastmod>` : ""}
  </url>`).join("\n")}
</urlset>
`;
await writeFile("sitemap.xml", sitemap, "utf8");
console.log(`Generated ${posts.length} article pages and sitemap.xml`);
