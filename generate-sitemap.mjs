import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";
import { firebaseConfig } from "../firebase-config.js";
import { mkdir, writeFile, rm } from "node:fs/promises";
import path from "node:path";

const SITE_URL = "https://tohkatsubrass.github.io/Tohkatsu-Brass/";
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));

const toDate = value => {
  if (!value) return "";
  if (typeof value.toDate === "function") return value.toDate().toISOString().slice(0, 10);
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
};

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

  const eventInfo = categories.includes("演奏会情報")
    ? [
        post.eventDate ? `<p><strong>開催日：</strong>${escapeHtml(post.eventDate)}</p>` : "",
        post.eventLocation ? `<p><strong>会場：</strong>${escapeHtml(post.eventLocation)}</p>` : ""
      ].join("")
    : "";

  const page = `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} | TOHKATSU BRASS</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${canonical}">
  <style>
    *{box-sizing:border-box}
    body{margin:0;background:#f6f5f0;color:#1b3039;font-family:system-ui,-apple-system,"Noto Sans JP",sans-serif;line-height:1.9}
    main{width:min(860px,calc(100% - 40px));margin:clamp(48px,9vw,100px) auto}
    .eyebrow{font-size:11px;letter-spacing:.16em;color:#a27b52}
    time{display:block;margin:22px 0 8px;color:#788287;font-size:13px}
    h1{font-size:clamp(25px,5vw,38px);line-height:1.45;margin:8px 0 22px}
    .categories{font-size:12px;color:#788287}
    .event{margin:24px 0;padding:16px 20px;border-left:2px solid #a27b52;background:#eeede7}
    .event p{margin:4px 0}
    .body{margin-top:34px;white-space:pre-wrap;overflow-wrap:anywhere}
    a{display:inline-block;margin-top:52px;color:#765332;text-decoration:none;border-bottom:1px solid currentColor;padding-bottom:3px}
  </style>
</head>
<body>
  <main>
    <div class="eyebrow">TOHKATSU BRASS / INFORMATION</div>
    <time datetime="${escapeHtml(date)}">${escapeHtml(date)}</time>
    <h1>${escapeHtml(title)}</h1>
    <div class="categories">${escapeHtml(categories.join("・"))}</div>
    ${eventInfo ? `<section class="event">${eventInfo}</section>` : ""}
    <div class="body">${escapeHtml(body)}</div>
    <a href="${SITE_URL}#all-news">← お知らせ一覧に戻る</a>
  </main>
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
