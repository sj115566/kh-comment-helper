# 產生可部署的 docs 資料夾
# 用法：python build.py
#
# docs/index.html      網頁（評語提示詞產生器＋書籤安裝）
# docs/comment-fill.js  評語自動填入（書籤會從網站載入這支）
# docs/life-fill.js     生活檢核表填入（書籤會從網站載入這支）
#
# 部署：把整個 docs 資料夾的檔案上傳到 GitHub Pages 等靜態網站。
# 老師安裝的是「載入器」書籤，之後只要更新網站上的 .js，老師不用重裝書籤。
#
# 每次更新請改 VERSION，老師點書籤時面板標題會顯示版本，方便確認是不是最新版。
import pathlib

VERSION = "1.1"

here = pathlib.Path(__file__).parent
out = here / "docs"
out.mkdir(exist_ok=True)

# (原始碼, 網站上的檔名)
SCRIPTS = [
    ("評語自動填入.js", "comment-fill.js"),
    ("生活檢核表自動填入.js", "life-fill.js"),
]

for src_name, out_name in SCRIPTS:
    code = (here / src_name).read_text(encoding="utf-8").replace("__VERSION__", VERSION)
    (out / out_name).write_text(code, encoding="utf-8")
    print(f"OK  {src_name} -> docs/{out_name}")

page = (here / "page_template.html").read_text(encoding="utf-8").replace("__VERSION__", VERSION)
(out / "index.html").write_text(page, encoding="utf-8")
print(f"OK  docs/index.html  (v{VERSION})")
