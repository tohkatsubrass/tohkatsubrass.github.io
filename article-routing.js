// 記事カードを、生成済みの独立した記事ページへ移動させる。
// admin.js の既存クリック処理より先に動かし、管理機能には触れない。
document.addEventListener("click", event => {
  const article = event.target.closest?.("[data-tb-post]");
  if (!article) return;

  const postId = article.dataset.tbPost;
  if (!postId) return;

  event.preventDefault();
  event.stopImmediatePropagation();

  const destination = new URL(
    `./articles/${encodeURIComponent(postId)}/`,
    document.baseURI
  );
  location.href = destination.href;
}, true);

document.addEventListener("keydown", event => {
  if (event.key !== "Enter" && event.key !== " ") return;

  const article = event.target.closest?.("[data-tb-post]");
  if (!article) return;

  const postId = article.dataset.tbPost;
  if (!postId) return;

  event.preventDefault();
  event.stopImmediatePropagation();

  const destination = new URL(
    `./articles/${encodeURIComponent(postId)}/`,
    document.baseURI
  );
  location.href = destination.href;
}, true);
