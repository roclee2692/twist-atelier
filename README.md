# 魔尺互动工坊

无需构建步骤的浏览器交互页面，可查看和编辑不同节数的魔尺造型、逐步播放变形，并保存当前造型。

## 本地运行

需要 Python 3。在仓库根目录运行：

```bash
python3 -m http.server 5198 --bind 127.0.0.1
```

然后打开 <http://127.0.0.1:5198>。页面会从 CDN 加载 Three.js 和字体，因此首次使用需要联网。

## 预设来源

页面中的部分经典魔尺造型公式来自 [Thomas Wolter 的魔尺图库](https://thomas-wolter.de/index_en.html)，其中一些造型注明来自 Albie Fiore 的官方手册。页面保留了来源标记；具体复用许可未在本项目中确认。请参阅 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 许可

本项目原创代码采用 MIT 许可。上述第三方造型公式不包含在 MIT 许可中。
