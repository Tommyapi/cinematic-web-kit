# cinematic-web-kit

一套 agent 技能加 7 个零依赖 JavaScript 模块，用来做「电影感、滚动驱动」的网站：滚动时画面像视频一样推进，标题是衬线大字，光标和 3D 让页面有实物手感。

[在线演示](https://tommyapi.github.io/cinematic-web-kit/demo/) | [English](README.md) | MIT

演示页的所有素材都是自己用 SVG 和 canvas 画的，没有第三方图片、字体和脚本。

## 内容

| 部分 | 说明 |
|---|---|
| `skill/cinematic-web-kit/` | Claude Code、Codex CLI 等读同一格式的 agent 通用的 `SKILL.md`。含设计标准、素材管线、性能预算、动效清单、反模式、双盲评审门禁。 |
| `src/` | 7 个原生 JS 模块，每个文件单独可用，零依赖，支持 `prefers-reduced-motion`、触屏和键盘。 |
| `demo/index.html` | 展示全部模块的单页。 |
| `tools/capture_steps.py` | 与机器负载无关的逐帧滚动录屏。 |
| `tools/make_frames.sh` | 视频转桌面和手机两套 WebP 帧序列加海报图。 |
| `tests/` | 单元测试和 Playwright 冒烟测试。 |

### 模块

| 模块 | 作用 | 触屏 | 键盘 |
|---|---|---|---|
| `scroll-scrub` | 视频或帧序列随滚动播放，带分段文字层，支持程序绘制帧 | 原生滚动 | 原生滚动 |
| `zoom-pullback` | 滚动时主视觉拉远成圆角面板，露出周围页面 | 原生滚动 | 原生滚动 |
| `arc-carousel` | 立体弧形轮播：拖拽、惯性、吸附 | 拖拽、甩动 | 方向键、Home、End |
| `glass-tilt` | 光标倾斜加高光 | 手指按下时倾斜 | 聚焦后方向键，Esc 复位 |
| `fan-deck` | 悬停卡片扇形展开，悬停的那张抬起 | 点按切换 | Enter、方向键、Esc |
| `cursor-swarm` | 主题物体被光标扰动再弹回；可传自定义 sprite；进视口才运行 | 手指拖动 | 方向键移动虚拟光标 |
| `counter` | 数字计数，终值有兜底 | 无需 | 无需 |

GSAP ScrollTrigger 和 Lenis 是可选增强：在支持的模块里传 `scrollTrigger: true` 或 `lenis: 实例` 即可，没有它们也完全能用。

## 快速开始

```html
<script src="src/counter.js"></script>
<script src="src/fan-deck.js"></script>

<span data-cwk-counter="1200">1,200</span>
<div id="deck" style="width:420px;height:300px"> <div class="card">A</div> <div class="card">B</div> <div class="card">C</div> </div>

<script>
  CWK.counter.auto(document);
  CWK.fanDeck(document.getElementById('deck'), { spread: 56 });
</script>
```

每个模块返回带 `destroy()` 的实例，并在元素上写 `data-cwk-state`。各模块的标记和参数表见 [`skill/cinematic-web-kit/references/interactions.md`](skill/cinematic-web-kit/references/interactions.md)。

### 安装技能

```bash
# Claude Code
cp -r skill/cinematic-web-kit ~/.claude/skills/
# Codex CLI
cp -r skill/cinematic-web-kit ~/.codex/skills/
```

之后让 agent「把这个站做成电影感」或「加一个 scroll-scrub 首屏」即可。

## 素材管线

```
AI 关键帧  ->  图生视频模型  ->  ffmpeg 编码  ->  scroll-scrub
```

先生成一张关键帧图，用任意图生视频模型让它动起来，再用 `tools/make_frames.sh` 切成帧序列（或编码成短关键帧间隔的视频），接入 `scroll-scrub`。整条管线不需要付费素材库，也不绑定某个厂商：用你手上已有的图像模型和图生视频模型即可。适合 scrub 的镜头规则（一个镜头、匀速偏慢、主体不出画）在 `references/asset-pipeline.md`。

## 与机器负载无关的滚动录屏

```bash
python tools/capture_steps.py https://example.com out.mp4 --seconds 30 --fps 12
```

实时录屏滚动驱动的页面，机器一忙就掉帧，同一个站在忙的机器上看起来卡、在空闲机器上顺畅。`capture_steps.py` 每一帧都把页面滚到确定位置，等 scrub 和动画落定后再截图，所以任何负载下录出来都一样。

## 双盲评审门禁

技能里带一套诚实的质量检查方法：新版本对比旧版本和真实标杆；两个互不知情的全新会话盲评，不一致再补第三票；不许挑票；统计拦截项，判断是规则在拦还是站本身差。见 `references/blind-review-gate.md`。

## 测试

```bash
npm install
npx playwright install chromium
npm test                # 单元 + 冒烟
npm run test:capture    # 用 capture_steps.py 录一遍 demo（需要 python playwright 和 ffmpeg）
```

`PW_CHROMIUM_PATH` 可以让测试使用已有的 Chromium 可执行文件。

## 与同类项目的区别

核对日期：2026-11-29。

| 项目 | 星数 | 是什么 | 本项目的区别 |
|---|---|---|---|
| [MustBeSimo/web-design-studio](https://github.com/MustBeSimo/web-design-studio) | 59 | 三个 agent 技能（构建、审计、落地页策略），28 个在线示例，可选 React 组件 | 本项目是无框架、可单文件引入的交互模块，另有素材本身的生成管线和评审方法。它的审计与策略技能可以搭配使用。 |
| [omarkhandji-commits/scroll-3d-cinematic-stack](https://github.com/omarkhandji-commits/scroll-3d-cinematic-stack) | 2 | 围绕 Three.js、WebGL、WebGPU、GSAP、WebCodecs 的证据优先 agent 技能 | 那是一套技术栈。这里 GSAP、Lenis 都是可选，也不要求 3D 库：交互模块是一个下午就能读完的原生 JS。 |
| [icryptan/cinematic-site-skill](https://github.com/icryptan/cinematic-site-skill) | 2 | 覆盖品牌简报、视觉参考、Three.js、滚动动效、桌面与手机验证的 agent 技能 | 同样是流程型技能；本项目额外提供现成模块、带测试的可运行 demo，以及录屏和门禁工具。 |

本项目的差异：

1. 可直接引入的零依赖交互模块，带 reduced-motion、触屏、键盘路径，并有测试。
2. 零边际成本的素材管线：AI 关键帧、图生视频、scroll-scrub。
3. 与负载无关的逐帧滚动录屏，评审不会被繁忙的机器带偏。
4. 双盲评审门禁，以及判断「规则在拦还是站本身差」的方法。

## Support / 打赏

If this project saved you time, you can buy the author a coffee in crypto. Thank you!
如果这个项目帮到了你，欢迎用加密货币打赏支持，谢谢！

| Network | Asset | Address |
|---|---|---|
| TRON (TRC20) | USDT | `TNGdTwE6opH6rmUyoG1JUR7FSyEb4k273R` |
| Ethereum / BNB Chain / Polygon | USDT | `0x59c43144a862b351fa1086ae842d1327c9d91613` |
| Ethereum / Arbitrum / Base | ETH | `0x59c43144a862b351fa1086ae842d1327c9d91613` |
| Bitcoin | BTC | `1RS6tWXHregLfEsiPzVUCUBuhgDg5uTSV` |
| Solana | USDT | `HZguEXfTtLChNdJTxAYCbcGscaqikz8JYrEpUhEyeVd9` |

Please send only the listed asset on the listed network. Other tokens or networks may be lost.
请按表中对应的网络转对应的币种，转错币种或网络可能无法找回。

## License

[MIT](LICENSE)
