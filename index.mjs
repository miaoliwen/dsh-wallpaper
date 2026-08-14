// dsh-wallpaper — 将本地图片注入为 DSH (DeepSeek Harness) Web 界面背景壁纸。
// 纯 Host 插件：通过 webServer 注册 图片/样式/脚本 路由，并用 webServer.tapIndex
// 注入 index.html；右下角提供 开/关 + 透明度滑杆，localStorage 记忆，重启后自动生效。
// 不依赖客户端模块打包。
//
// 配置（在 profile 的 cordis.patch.yml 中以相同 id 覆盖）：
//   imagePath: 本地壁纸图片绝对路径（png/jpg/jpeg/webp/gif，单图 ≤16MB）。
//              留空则使用内置默认壁纸（assets/zhouye.jpg）。

import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

export const name = 'dsh-wallpaper'
export const inject = ['webServer', 'fs']

export const config = {
  imagePath: '',
}

const ROUTE_PNG = '/dsh-wallpaper/wallpaper.png'
const ROUTE_CSS = '/dsh-wallpaper/wallpaper.css'
const ROUTE_JS = '/dsh-wallpaper/wallpaper.js'

const DEFAULT_IMAGE = join(dirname(fileURLToPath(import.meta.url)), 'assets', 'zhouye.jpg')

const MIME_BY_EXT = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif'
}

const WALLPAPER_CSS = [
  'body::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;',
  'background-image:url("' + ROUTE_PNG + '");background-size:cover;background-position:center;',
  'background-repeat:no-repeat;opacity:var(--dsh-wp-opacity,0.4)}',
  'body{--dsw-alias-bg-base:rgba(255,255,255,var(--dsh-wp-alpha,0.55))!important;',
  '--dsw-specific-sidebar-fill:rgba(249,250,251,var(--dsh-wp-alpha,0.55))!important}',
  'body[data-ds-dark-theme]{--dsw-alias-bg-base:rgba(21,21,23,var(--dsh-wp-alpha,0.55))!important;',
  '--dsw-specific-sidebar-fill:rgba(21,21,23,var(--dsh-wp-alpha,0.55))!important}'
].join('')

// 控制条脚本：纯原生 DOM，localStorage 记忆设置。
// opacity: 0-100 滑杆值；enabled: 开关。关闭或 0 时隐藏壁纸并恢复不透明底色。
const WALLPAPER_JS = [
  '(function(){',
  'var KEY="dsh-wallpaper";',
  'var state={enabled:true,opacity:40};',
  'try{var s=JSON.parse(localStorage.getItem(KEY)||"null");',
  'if(s&&typeof s==="object"){',
  'if(typeof s.enabled==="boolean")state.enabled=s.enabled;',
  'if(typeof s.opacity==="number")state.opacity=Math.max(0,Math.min(100,s.opacity));',
  '}}catch(e){}',
  'var root=document.documentElement;',
  'function apply(){',
  'var on=state.enabled&&state.opacity>0;',
  'root.style.setProperty("--dsh-wp-opacity",String(on?state.opacity/100*0.9:0));',
  'root.style.setProperty("--dsh-wp-alpha",String(on?0.55:1));',
  '}',
  'function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){}}',
  'var panel=document.createElement("div");',
  'panel.setAttribute("style","position:fixed;right:16px;bottom:16px;z-index:2147483000;display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:10px;background:rgba(28,28,32,0.85);border:1px solid rgba(255,255,255,0.14);color:#eee;font:12px/1 -apple-system,BlinkMacSystemFont,\\"Segoe UI\\",\\"Microsoft YaHei\\",sans-serif;box-shadow:0 4px 16px rgba(0,0,0,0.3);user-select:none");',
  'var label=document.createElement("span");label.textContent="壁纸";',
  'var toggle=document.createElement("button");',
  'toggle.textContent=state.enabled?"开":"关";',
  'toggle.setAttribute("style","border:1px solid rgba(255,255,255,0.2);border-radius:6px;background:"+(state.enabled?"#4176e6":"transparent")+";color:#fff;padding:2px 8px;cursor:pointer;font-size:12px");',
  'toggle.onclick=function(){state.enabled=!state.enabled;toggle.textContent=state.enabled?"开":"关";toggle.style.background=state.enabled?"#4176e6":"transparent";apply();save();};',
  'var slider=document.createElement("input");',
  'slider.type="range";slider.min=0;slider.max=100;slider.value=String(state.opacity);',
  'slider.setAttribute("style","width:110px;accent-color:#4176e6");',
  'var pct=document.createElement("span");',
  'pct.setAttribute("style","width:34px;text-align:right;font-variant-numeric:tabular-nums");',
  'pct.textContent=state.opacity+"%";',
  'slider.oninput=function(){state.opacity=Number(slider.value);pct.textContent=slider.value+"%";apply();save();};',
  'panel.appendChild(label);panel.appendChild(toggle);panel.appendChild(slider);panel.appendChild(pct);',
  'document.body.appendChild(panel);',
  'apply();',
  '})();'
].join('\n')

export function apply(ctx) {
  const webServer = ctx.webServer
  const fs = ctx.fs
  const imagePath = String(ctx.config.imagePath || '').trim()

  let cachedBytes = null
  let cachedMime = 'image/jpeg'
  const loadImage = async () => {
    if (cachedBytes) return cachedBytes
    if (imagePath) {
      const target = await fs.resolve(imagePath)
      cachedBytes = await fs.readBytes(target, undefined, 16 * 1024 * 1024)
      const ext = (imagePath.match(/\.[a-z0-9]+$/i) || [''])[0].toLowerCase()
      cachedMime = MIME_BY_EXT[ext] || 'application/octet-stream'
    } else {
      cachedBytes = await readFile(DEFAULT_IMAGE)
      cachedMime = 'image/jpeg'
    }
    return cachedBytes
  }

  ctx.effect(() => {
    const disposePng = webServer.register({
      kind: 'exact',
      path: ROUTE_PNG,
      handler: async (req, res) => {
        try {
          const bytes = await loadImage()
          res.writeHead(200, {
            'Content-Type': cachedMime,
            'Content-Length': bytes.length,
            'Cache-Control': 'public, max-age=86400'
          })
          res.end(bytes)
        } catch (err) {
          console.error('[dsh-wallpaper] image route failed:', err)
          res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' })
          res.end('wallpaper unavailable')
        }
      }
    })
    const disposeCss = webServer.register({
      kind: 'exact',
      path: ROUTE_CSS,
      handler: (req, res) => {
        res.writeHead(200, {
          'Content-Type': 'text/css; charset=utf-8',
          'Cache-Control': 'public, max-age=3600'
        })
        res.end(WALLPAPER_CSS)
      }
    })
    const disposeJs = webServer.register({
      kind: 'exact',
      path: ROUTE_JS,
      handler: (req, res) => {
        res.writeHead(200, {
          'Content-Type': 'text/javascript; charset=utf-8',
          'Cache-Control': 'public, max-age=3600'
        })
        res.end(WALLPAPER_JS)
      }
    })
    const disposeTap = webServer.tapIndex((html) => {
      const inject = '<link rel="stylesheet" href="' + ROUTE_CSS + '">' +
        '<script src="' + ROUTE_JS + '"></scr' + 'ipt>'
      if (html.indexOf('</head>') !== -1) return html.replace('</head>', inject + '</head>')
      return html + inject
    })
    return () => {
      disposePng()
      disposeCss()
      disposeJs()
      disposeTap()
    }
  })
}
