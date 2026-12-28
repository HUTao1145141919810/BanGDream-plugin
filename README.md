# BanGDream-plugin

云崽（Yunzai）能用的 BanG Dream! 查询插件，同时支持老邦和《BanG Dream! Our Notes》（新邦）。当前版本：v0.4.0。

老邦相关功能移植自 Koishi 插件 [koishi-plugin-tsugu-bangdream-bot](https://github.com/Yamamoto-2/tsugu-bangdream-bot)（作者 Yamamoto-2），走 tsugu 后端与 bestdori 数据；新邦相关功能基于 [Tomori-ournotes-bot](https://github.com/Sugar51243/Tomori-ournotes-bot) 后端实现，需要自己部署后端并配置地址，数据来自 bdon.moe 及其备用源。

## 先说清楚：这插件是AI写的

本项目是 **vibe coding** 产物：代码由 AI 按对话迭代生成，**未经人工逐行审查**，验证以“接口跑通 + 出图目检”为主。

- 不保证正确性、安全性、稳定性与长期维护；请自行评估后使用
- 上游数据与接口随时可能变动，本项目不承诺跟进
- 欢迎 fork / 修改 / 提 issue，但不保证响应

**代码可能有没测出来的问题，请自行检查后再部署，别拿生产环境冒险。** 介意的话可以只用上游的 tsugu/Koishi 版本，或者自己二改。

## 截图

`#邦多利帮助`：

<img src="docs/img/help-old.png" width="420" alt="老邦帮助图">

`#新邦帮助`：

<img src="docs/img/help-ournotes.png" width="420" alt="新邦帮助图">

`#邦多利查角色 户山香澄`：

<img src="docs/img/old-character.png" width="360" alt="老邦查角色">

| 新邦 `#新邦查角色 丰川祥子` | 新邦 `#新邦查曲 迷星叫` |
| :---: | :---: |
| <img src="docs/img/ournotes-character.png" width="330" alt="新邦查角色"> | <img src="docs/img/ournotes-song.png" width="330" alt="新邦查曲"> |

## 安装

在云崽根目录开终端：

```bash
cd plugins
git clone https://github.com/HUTao1145141919810/BanGDream-plugin.git
```

装完重启云崽，发 `#邦多利帮助` 和 `#新邦帮助` 能出帮助图就算装好了。

插件没有自己的 `node_modules`，直接用云崽根目录自带的 `axios`、`yaml`、`puppeteer` 和系统里的 Chrome/Chromium。整合包通常都有，不用额外装。

### 更新

git clone 装的，直接 `git pull` 或者用云崽的更新命令拉一下，更新完 `#重启` 才生效。

主人也可以用插件指令更新：

| 指令 | 作用 |
| --- | --- |
| `#邦多利更新` | 拉取 GitHub 最新代码，只做 fast-forward，不动本地未提交的改动 |
| `#邦多利强制更新` | 丢弃本地已跟踪文件的未提交改动并强制更新 |

云崽的 `#全部更新` / `#全部强制更新` 也会自动识别并更新本插件（目录里需要有 `.git`）。`configs/config.yaml`、`configs/bind.yaml` 已通过 `.gitignore` 排除，更新不会覆盖个人配置和绑定数据。

## 配置

默认配置在 `configs/defaults/config.yaml`，自己的配置写到 `configs/config.yaml`，重启或发一次设置指令后生效。也可以在云崽的锅巴面板里改。

老邦配置：

| 字段 | 说明 |
| --- | --- |
| `backendUrls` | tsugu 后端列表，第一个是默认，前面的失败会按顺序试后面的；默认 `http://tsugubot.com:8080` |
| `defaultServer` | 默认服务器列表，按顺序查，可选 `jp` / `en` / `tw` / `cn` / `kr`，默认 `cn jp` |
| `useEasyBG` | 简易背景，出图快一点但背景朴素 |
| `compress` | 让后端压缩图片，传输快、清晰度略降 |
| `helpBg` | 帮助图背景，相对插件目录或绝对路径，留空用默认粉色背景 |
| `cacheDays` | 图片缓存天数，`0` 为不缓存 |
| `prefixAliases` | 帮助菜单展示用的前缀别名 |

新邦配置：

| 字段 | 说明 |
| --- | --- |
| `ournotesBackendUrl` | Tomori 后端地址，默认 `http://127.0.0.1:3002` |
| `ournotesDefaultServer` | 新邦默认服务器，可选 `tw` / `jp` / `kr` / `en`，默认 `tw jp`（新邦没有国服） |
| `ournotesCompress` | 新邦出图是否压缩，`true` 出 JPEG，`false` 出 PNG |
| `ournotesCacheDays` | 新邦图片缓存天数，`0` 为不缓存 |

配置修改后会在下一次命令时重新读取，不用重启云崽。主人也可以用 `#新邦设置` 改新邦配置，例如：

```text
#新邦设置 backendUrl http://127.0.0.1:3002
#新邦设置 defaultServer tw jp
#新邦设置 compress 开
#新邦设置 cacheDays 7
```

老邦可用 `#邦多利服务器 jp` 切默认服务器，`#邦多利设置` 查看配置（主人可在这里改配置项），`#邦多利状态` 看后端连接。

## 新邦后端部署

新邦的数据不走 tsugu 公共后端，需要自己部署一份 Tomori 后端。没有后端时老邦功能照常能用，新邦指令会连不上。

```bash
git clone https://github.com/Sugar51243/Tomori-ournotes-bot.git
cd Tomori-ournotes-bot/bot
npm install
cp .env.example .env
npm run build && npm start
```

注意事项：

- 运行时需要 Node.js 20 及以上；启动目录是 `bot/`，`.env`、`cache/`、`data/` 都相对它解析。
- 默认监听 `http://127.0.0.1:3002`，可用 `GET /health` 检查是否正常。这个服务没有访问鉴权，不要直接暴露到公网，只建议本机或内网用。
- 默认数据源是 `bdon.moe`，需要能访问 `bdon.moe` 相关域名；可在 `.env` 里配置备用源。Linux 部署要自备中文字体，否则出图中文会异常。
- 社区功能需要另外部署 `database/` 并配数据库；本插件目前不依赖社区功能，普通查询不配也能用。
- 可选网页平台不随 Tomori 仓库发布，插件当前也没有接入依赖网页平台的查玩家、B25、组卡、账号包等功能。

后端启动后在云崽里发 `#新邦状态`，看到后端地址正常、延迟有返回就可以用了。地址不是本机 3002 的话，改 `configs/config.yaml` 的 `ournotesBackendUrl`，或者用 `#新邦设置 backendUrl http://地址:端口`。

## 指令

### 老邦

前缀支持 `#邦多利`、`#邦邦`、`#bdl`、`#bangdream`，`#邦多利帮助` 看完整帮助图。

- 查曲：`#邦多利查曲 <歌名/ID>`、`#邦多利谱面 <ID> [难度]`、`#邦多利定数 <歌名/ID>`、`#邦多利随机曲`
- 查卡与角色：`#邦多利查卡 <角色名/卡ID>`、`#邦多利卡面 <卡ID>`、`#邦多利查角色 <角色名>`
- 活动与卡池：`#邦多利查活动 [ID]`、`#邦多利查卡池 [ID]`
- 榜线与抽卡：`#邦多利 ycx <档位> [活动ID]`、`#邦多利 ycxall`、`#邦多利抽卡 [次数]`
- 玩家：`#邦多利绑定 <玩家ID>`、`#邦多利绑定教程`、`#邦多利id`、`#邦多利名片`
- 设置：`#邦多利服务器`、`#邦多利状态`、`#邦多利设置`

### 新邦

统一用 `#新邦` 前缀，`#新邦帮助` 按分类看完整帮助图。

- 歌曲与谱面：`#新邦查曲 <歌名/ID>`、`#新邦谱面 <歌名/ID> [EZ|NM|HD|EX] [镜像] [速度7.5]`、`#新邦随机曲`、`#新邦曲表 [活动/最新/效率]`
- 角色与卡片：`#新邦查角色 <角色名/ID>`、`#新邦查卡 <角色名/卡ID> [角色卡|支援卡]`、`#新邦卡面 <卡ID>`、`#新邦查乐团 <乐团名/ID>`、`#新邦查贴纸 [关键词/ID/全部]`
- 活动与榜线：`#新邦查活动 [活动名/ID/最新]`、`#新邦查卡池`、`#新邦抽卡`、`#新邦 ycx`、`#新邦 ycxall`、`#新邦公告`、`#新邦歌榜`、`#新邦单曲榜`
- 状态与设置：`#新邦状态`、`#新邦设置`

新邦暂未接入玩家绑定、查玩家和名片这类依赖额外接口/网页平台的功能。

## 常见问题

**新邦指令没反应或报连不上后端？**

先确认 Tomori 后端已经启动，浏览器或终端访问 `http://127.0.0.1:3002/health` 有返回，再发 `#新邦状态` 看插件配置的后端地址对不对。

**出图失败？**

一般是云崽的 puppeteer 或系统 Chrome 没装好，换张图、重启云崽或检查 Puppeteer 启动日志。

**老邦查询偶尔超时？**

公共 tsugu 后端高峰期可能限速，可以自己部署 tsugu 后端，然后把地址加到 `backendUrls` 里。

**老邦绑定一次后换群还要重新绑吗？**

不用。玩家 ID 绑定按 QQ 号全局保存，同一账号下所有群和私聊共用，存在 `configs/bind.yaml`。

## 致谢

- [Yamamoto-2/tsugu-bangdream-bot](https://github.com/Yamamoto-2/tsugu-bangdream-bot)：老邦原插件兼后端，指令、协议和查询逻辑照它来的，没它就没老邦这部分。
- [Sugar51243/Tomori-ournotes-bot](https://github.com/Sugar51243/Tomori-ournotes-bot)：新邦后端，新邦的接口、出图和数据都靠它。
- [bestdori](https://bestdori.com/)：老邦数据来源。
- [bdon.moe](https://bdon.moe/)：新邦数据来源，Tomori 的默认上游。
- [TRSS-Yunzai](https://github.com/TimeRainStarSky/Yunzai)：插件框架，指令、消息和图片都靠它。
- [puppeteer](https://github.com/puppeteer/puppeteer)：出图用的无头浏览器。

## 许可与免责

MIT，全文见 [LICENSE](LICENSE)。

- 老邦原插件 [tsugu-bangdream-bot](https://github.com/Yamamoto-2/tsugu-bangdream-bot) 是 MIT，新邦后端 [Tomori-ournotes-bot](https://github.com/Sugar51243/Tomori-ournotes-bot) 也是 MIT；
- 功能仅限交流学习，禁止任何盈利行为；
- BanG Dream!、Our Notes 的名称和素材归 Bushiroad、Craft Egg 等官方所有，本插件只调用公开或自建后端接口，不打包任何游戏素材；
- 老邦绑定只保存玩家 ID，不保存游戏账号密码；公共后端、上游数据源和游戏接口随时可能变动或限流，数据请以官方和上游为准；
- 使用本插件产生的账号异常、数据丢失、封禁或其他直接、间接损失，作者不承担责任，请自行评估后使用。