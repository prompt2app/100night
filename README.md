<p align="center"><img src="extension/icons/128.png" width="88"></p>
<h1 align="center">100night 百夜</h1>
<p align="center">好看、好调的网页深色模式浏览器扩展（Chrome / Edge）</p>
<p align="center">简体中文 · <a href="README.en.md">English</a></p>
<p align="center"><a href="https://github.com/prompt2app/100night/releases/latest">下载 Download</a> · <a href="https://prompt2app.dev/apps/100night/">介绍页</a></p>

---

用了很多年 Dark Reader，总觉得变暗后的网页「灰扑扑」、设置藏得深、定时切换时灵时不灵。百夜在 Dark Reader 成熟的变暗引擎之上，重新做了配色、切换逻辑和设置面板。

<p align="center">
  <img src="docs/popup.png" width="300">
  <img src="docs/site-github.png" width="520">
</p>

> ✨ 本项目通过 **[Prompt2App](https://prompt2app.dev)** 在线生成：一句话描述想要的软件，AI 自动写出完整工程并打包。想要类似的软件？[一句话生成一个 →](https://prompt2app.dev/create)
> <br/>
> Generated online with **[Prompt2App](https://prompt2app.dev)** — describe the app you want in one sentence and AI builds it.

<!-- guide:start -->
## 使用说明

### 深色模式，一点就开
**跟随系统，到点自动变暗。** `跟随系统` `按时间` `一直开` `关闭`

![深色模式，一点就开](docs/guide/100night-popup.png)

点工具栏上的百夜图标，选择跟随系统、按时间、一直开或关闭。到点或系统切换深浅色时，已经打开的网页立即跟着变，不用刷新。

1. 在 Chrome 里打开 chrome://extensions（Edge 打开 edge://extensions），开启右上角「开发者模式」
2. 点「加载未打包的扩展程序」，选中解压好的 100night 文件夹
3. 点工具栏上的百夜图标，选择切换方式

### 四套配色，任你挑
**炭灰、柔和、纯黑、暖灰。** `炭灰` `柔和` `纯黑` `暖灰`

![四套配色，任你挑](docs/guide/100night-presets.png)

同一个网页的四种配色效果。网站的品牌色，比如蓝色顶栏、红色按钮，四套配色里都会保留。

1. 打开面板，在「配色」里点一下想要的颜色
2. 喜欢哪个就用哪个，随时可以换

### 网站也好看
**GitHub、维基百科，看着舒服。** `跟随规则` `始终深色` `不变暗`

![网站也好看](docs/guide/100night-github.png)

![网站也好看](docs/guide/100night-wikipedia.png)

深灰色的小图标会自动提亮，彩色的 Logo 和头像不受影响。网站本身是深色的，就直接用它自己的深色，不做二次处理。

1. 打开面板，看当前网站
2. 想跟着规则走，选「跟随规则」；想一直暗，选「始终深色」；不想变暗，选「不变暗」

### 按时间和细调
**设个时间段，亮度再调调。** `按时间` `细调`

![按时间和细调](docs/guide/100night-settings.png)

选「按时间」后设好开始和结束时间，到点自动切换。展开「细调」，可以拖动亮度、对比度、暖色、灰度的滑块，还能勾选「只用于当前网站」。

1. 面板里选「按时间」，设好开始和结束时间
2. 展开「细调」，拖动滑块调到舒服为止
3. 想只对这个网站生效，勾选「只用于」当前网站

## 更多实用功能

| 功能 | 怎么用 | 快捷键 |
|---|---|---|
| 显示不对劲？换成简单反色 | 个别网站用深色模式会显示不正常，点面板里的「换成简单反色」，换一种更简单的处理方式。 | `换成简单反色` |
| 图片稍微调暗 | 图片会稍微调暗一点，不会被整个反色，照片看着更自然。 | `图片稍微调暗` |
| 恢复默认 | 细调的亮度、对比度等设置调乱了，点「恢复默认」就回到最初的样子。 | `恢复默认` |
| 网站自带深色，不再处理 | 勾选后，网站自己有深色模式时，百夜就不再二次处理，避免颜色发乱。 | `网站自带深色时不处理` |

<!-- guide:end -->

## 特点

- **更好看的深色**：炭灰 / 柔和 / 纯黑 / 暖灰四套配色，保留网站品牌色；照片稍微调暗、不反色
- **深灰图标自动提亮**：很多网站用深灰色 SVG 小图片画工具栏图标，变暗后看不见。百夜会分析像素，把「透明底 + 深色单色」的小图标自动反色，彩色 Logo、头像不受影响
- **识别网站自带深色**：网站本身是深色、或会跟随系统变深，就用网站自己的，不二次处理
- **切换规则只有一处**：跟随系统 / 按时间 / 一直开 / 关闭。到点或系统切换时，已打开的网页**立即生效，不用刷新**；电脑睡眠唤醒后也会重新检查
- **当前网站优先**：打开面板第一眼就是当前网站——跟随规则 / 始终深色 / 不变暗；显示不对劲一键换成简单反色；细调可以只作用于当前网站
- **网页动态样式也能变暗**：按 MV3 规范在页面主环境安装样式监听，CSS-in-JS 网站同样有效
- **隐私**：不需要账号，设置只保存在本机。只有点弹窗底部的「反馈问题」并提交时，才会把你填写的内容（问题描述、可选的联系方式和截图）发送到 prompt2app.cn；检查新版本只是读取一个版本信息文件，不带任何本机数据

## 安装

还未上架商店，先用开发者模式安装：

1. 到 [Releases](https://github.com/prompt2app/100night/releases/latest) 下载 `100night-x.y.z.zip`，解压到一个固定的文件夹（之后别删）
2. 打开 `chrome://extensions`（Edge 为 `edge://extensions`），打开右上角「开发者模式」
3. 点「加载已解压的扩展程序」，选择解压出来的文件夹

也可以 `git clone` 本仓库，选择里面的 `extension/` 文件夹。

更新：拉取最新代码后，在扩展页点百夜卡片上的刷新按钮 ↻。

## 开发

```bash
npm install
npm test                  # 无界面 Chromium 端到端测试，截图输出到 test/out/
node test/e2e.mjs --timer # 额外真实等待一次定时切换（约 1 分钟）
```

升级 Dark Reader 引擎：

```bash
npm i darkreader@latest
cp node_modules/darkreader/darkreader.js extension/lib/
npm run build-proxy
```

目录结构：

```
extension/
  manifest.json
  lib/darkreader.js         Dark Reader 引擎（MIT）
  lib/darkreader-proxy.js   由脚本生成，页面主环境的样式监听
  src/content.js            每个标签页自己判断是否变暗、即时切换
  src/icons.js              深灰单色小图标识别
  src/shared.js             配色预设、切换规则
  src/popup.*               设置面板
test/e2e.mjs                端到端测试
```

## 致谢

变暗引擎来自 [Dark Reader](https://github.com/darkreader/darkreader)（MIT），许可见 `extension/lib/darkreader.LICENSE`。

## 许可

MIT © prompt2app
