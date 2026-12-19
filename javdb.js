// javdb.js - T3 格式（官方 App API 版，X-JD v2 设备签名 + 官网磁链回退）
// API: https://jdforrepam.com  + X-JD headers (App 1.9.44)
// 磁链接口需登录，详情页改从 javdb 官网 HTML 抓取

const API_HOST = 'https://jdforrepam.com'
const CDN_BASE = 'https://c0.jdbstatic.com/covers'
const API_UA = 'Dart/3.14 (dart:io)'
const PAGE_SIZE = 24

const APP_KEY_ID = 'zgderkluz0'
const APP_KEY = 'e1184d85e8e82e466ecc6d6932462eeae0ef6856f15288222234d107b1f812b6'

const SITE_HOSTS = [
  'https://javdb581.com',
  'https://javdb.com',
  'https://javdb582.com',
  'https://javdb585.com',
  'https://javdb586.com',
  'https://javdb576.com'
]

// ========== SHA256 / HMAC-SHA256 ==========
function sha256Bytes(bytes) {
  var K = new Uint32Array([
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ])
  function rotr(x, n) { return (x >>> n) | (x << (32 - n)) }
  var l = bytes.length
  var withOne = new Uint8Array(((l + 9 + 63) & ~63))
  withOne.set(bytes)
  withOne[l] = 0x80
  var bitLen = l * 8
  withOne[withOne.length - 1] = bitLen & 0xff
  withOne[withOne.length - 2] = (bitLen >>> 8) & 0xff
  withOne[withOne.length - 3] = (bitLen >>> 16) & 0xff
  withOne[withOne.length - 4] = (bitLen >>> 24) & 0xff
  var H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19])
  var w = new Uint32Array(64)
  for (var i = 0; i < withOne.length; i += 64) {
    for (var t = 0; t < 16; t++) {
      var o = i + t * 4
      w[t] = (withOne[o] << 24) | (withOne[o + 1] << 16) | (withOne[o + 2] << 8) | withOne[o + 3]
    }
    for (t = 16; t < 64; t++) {
      var s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3)
      var s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10)
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0
    }
    var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7]
    for (t = 0; t < 64; t++) {
      var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)
      var ch = (e & f) ^ (~e & g)
      var t1 = (h + S1 + ch + K[t] + w[t]) >>> 0
      var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)
      var maj = (a & b) ^ (a & c) ^ (b & c)
      var t2 = (S0 + maj) >>> 0
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0
  }
  var out = new Uint8Array(32)
  for (var i = 0; i < 8; i++) {
    out[i * 4] = (H[i] >>> 24) & 255
    out[i * 4 + 1] = (H[i] >>> 16) & 255
    out[i * 4 + 2] = (H[i] >>> 8) & 255
    out[i * 4 + 3] = H[i] & 255
  }
  return out
}

function toUtf8Bytes(str) {
  str = String(str || '')
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str)
  var utf8 = unescape(encodeURIComponent(str))
  var arr = new Uint8Array(utf8.length)
  for (var i = 0; i < utf8.length; i++) arr[i] = utf8.charCodeAt(i)
  return arr
}

function bytesToHex(bytes) {
  var hex = ''
  for (var i = 0; i < bytes.length; i++) {
    hex += ((bytes[i] >> 4) & 0xf).toString(16) + (bytes[i] & 0xf).toString(16)
  }
  return hex
}

function hmacSha256Hex(keyStr, msgStr) {
  var key = toUtf8Bytes(keyStr)
  var block = 64
  if (key.length > block) key = sha256Bytes(key)
  var oKey = new Uint8Array(block)
  var iKey = new Uint8Array(block)
  for (var i = 0; i < block; i++) {
    var k = i < key.length ? key[i] : 0
    oKey[i] = k ^ 0x5c
    iKey[i] = k ^ 0x36
  }
  var msgBytes = toUtf8Bytes(msgStr)
  var inner = new Uint8Array(block + msgBytes.length)
  inner.set(iKey)
  inner.set(msgBytes, block)
  var innerHash = sha256Bytes(inner)
  var outer = new Uint8Array(block + 32)
  outer.set(oKey)
  outer.set(innerHash, block)
  return bytesToHex(sha256Bytes(outer))
}

function randomNonce() {
  var arr = new Uint8Array(16)
  for (var i = 0; i < 16; i++) arr[i] = Math.floor(Math.random() * 256)
  try {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(arr)
  } catch (e) {}
  return bytesToHex(arr)
}

function xjdSign(id, secret, method, path, query, bodyStr, ts, nonce) {
  var bodyBytes = toUtf8Bytes(bodyStr || '')
  var bodyHash = bytesToHex(sha256Bytes(bodyBytes))
  var message = ['JD2', method, path, query || '', bodyHash, String(ts), nonce, id].join('\n')
  return hmacSha256Hex(secret, message)
}

function qs(params) {
  if (!params) return ''
  var keys = Object.keys(params).filter(function (k) {
    var v = params[k]
    return v !== undefined && v !== null && String(v) !== ''
  }).sort()
  return keys.map(function (k) {
    return encodeURIComponent(k) + '=' + encodeURIComponent(String(params[k]))
  }).join('&')
}

function parseRes(res) {
  if (typeof res === 'string') return res
  if (res && res.content) return res.content
  if (res && res.body) return res.body
  if (res && res.data) return res.data
  return res
}

var deviceCreds = null

async function registerDevice() {
  var path = '/api/v2/devices'
  var ts = Math.floor(Date.now() / 1000)
  var nonce = randomNonce()
  var sig = xjdSign(APP_KEY_ID, APP_KEY, 'POST', path, '', '', ts, nonce)
  var headers = {
    'x-jd-ts': String(ts),
    'x-jd-nonce': nonce,
    'x-jd-sign': sig,
    'x-jd-key': APP_KEY_ID,
    'User-Agent': API_UA,
    'Accept': 'application/json',
    'Accept-Language': 'zh-CN,zh;q=0.9',
    'Content-Type': 'application/x-www-form-urlencoded'
  }
  console.log('registerDevice')
  var res = await req(API_HOST + path, { method: 'POST', headers: headers, body: '' })
  var txt = String(parseRes(res) || '').trim()
  if (!txt) throw new Error('设备注册空响应')
  var j = JSON.parse(txt)
  var data = (j && j.data) || {}
  if (!(j && (j.success === 1 || j.success === true)) || !data.device_id || !data.device_secret) {
    throw new Error((j && j.message) || '设备注册失败')
  }
  deviceCreds = { device_id: data.device_id, device_secret: data.device_secret }
  console.log('device registered: ' + deviceCreds.device_id)
  return deviceCreds
}

async function ensureDevice() {
  if (deviceCreds && deviceCreds.device_id && deviceCreds.device_secret) return deviceCreds
  return registerDevice()
}

function buildXjdHeaders(method, path, query, bodyStr, creds) {
  var ts = Math.floor(Date.now() / 1000)
  var nonce = randomNonce()
  var sig = xjdSign(creds.device_id, creds.device_secret, method, path, query || '', bodyStr || '', ts, nonce)
  return {
    'x-jd-ts': String(ts),
    'x-jd-nonce': nonce,
    'x-jd-sign': sig,
    'x-jd-device': creds.device_id,
    'User-Agent': API_UA,
    'Accept': 'application/json',
    'Accept-Language': 'zh-CN,zh;q=0.9'
  }
}

async function apiRequest(path, params) {
  var query = qs(params)
  var url = API_HOST + path + (query ? ('?' + query) : '')
  console.log('apiRequest: ' + url)

  async function doOnce(creds) {
    var headers = buildXjdHeaders('GET', path, query, '', creds)
    var res = await req(url, { method: 'GET', headers: headers })
    var body = parseRes(res)
    var txt = String(body || '').trim()
    if (!txt) throw new Error('API 空响应')
    var j = JSON.parse(txt)
    if (j && (j.success === 1 || j.success === true)) return j.data || {}
    var action = (j && j.action) || ''
    var msg = (j && (j.message || j.error)) || '接口异常'
    if (action === 'DeviceExpired' || action === 'InvalidSignature') {
      var err = new Error(String(msg))
      err.action = action
      throw err
    }
    if (action === 'UpgradeRequired' || /更新 App|UpgradeRequired/i.test(String(msg))) {
      throw new Error('API_UPGRADE_REQUIRED')
    }
    // 登录类错误向上抛，方便调用方走 HTML 回退
    if (action === 'JWTVerificationError' || action === 'LoginRequired' || action === 'Unauthorized') {
      var err2 = new Error(String(msg))
      err2.action = action
      throw err2
    }
    throw new Error(String(msg))
  }

  var creds = await ensureDevice()
  try {
    return await doOnce(creds)
  } catch (e) {
    if (e && (e.action === 'DeviceExpired' || e.action === 'InvalidSignature' ||
        /DeviceExpired|InvalidSignature/i.test(e.message || ''))) {
      deviceCreds = null
      creds = await registerDevice()
      return await doOnce(creds)
    }
    console.log('apiRequest failed: ' + path + ' ' + (e && e.message ? e.message : e))
    throw e
  }
}

function decodeHtml(s) {
  return String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
}

function withTimeout(promise, ms, label) {
  ms = ms || 5000
  return new Promise(function (resolve, reject) {
    var settled = false
    var timer = setTimeout(function () {
      if (settled) return
      settled = true
      reject(new Error((label || 'request') + ' timeout ' + ms + 'ms'))
    }, ms)
    try {
      Promise.resolve(promise).then(function (v) {
        if (settled) return
        settled = true
        clearTimeout(timer)
        resolve(v)
      }, function (e) {
        if (settled) return
        settled = true
        clearTimeout(timer)
        reject(e)
      })
    } catch (e) {
      if (settled) return
      settled = true
      clearTimeout(timer)
      reject(e)
    }
  })
}

async function fetchSiteHtml(path) {
  // 默认只试第一个域名，硬超时 4s
  var hosts = (typeof SITE_HOSTS !== 'undefined' && SITE_HOSTS.length) ? SITE_HOSTS.slice(0, 1) : ['https://javdb581.com']
  var host = hosts[0]
  var url = host + path
  console.log('fetchSiteHtml: ' + url)
  var res = await withTimeout(req(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml',
      'Accept-Language': 'zh-CN,zh;q=0.9',
      'Cookie': 'over18=1; locale=zh',
      'Referer': host + '/'
    },
    timeout: 4,
    timeoutMs: 4000
  }), 4000, 'site')
  var html = parseRes(res)
  html = typeof html === 'string' ? html : String(html || '')
  if (!html || html.length < 500) throw new Error('empty html')
  if (/just a moment|cf-browser-verification|challenge-platform|Attention Required|cf-challenge/i.test(html)) {
    throw new Error('CLOUDFLARE')
  }
  return html
}




function parseSiteMagnets(html) {
  html = String(html || '')
  var magnets = []
  var seen = {}

  function add(hash, name, size, files, tagsText, rawUrl) {
    hash = String(hash || '').toLowerCase()
    if (!hash || hash.length !== 40 || seen[hash]) return
    seen[hash] = true
    tagsText = String(tagsText || '')
    name = String(name || hash).trim()
    var isSub = /字幕|中字|subtitle|chs/i.test(tagsText + ' ' + name)
    var isHd = /高清|HD|1080|720|2160|4K/i.test(tagsText + ' ' + name)
    magnets.push({
      hash: hash,
      name: name,
      size: size ? Number(size) : 0,
      files_count: files ? Number(files) : 0,
      cnsub: isSub,
      has_cnsub: isSub,
      is_subtitle: isSub,
      hd: isHd,
      magnet_url: rawUrl || magnetUrl(hash, name)
    })
  }

  // JavDB 磁链表：div.item ... buttons
  var itemRe = /<div class="item[^"]*"[^>]*>([\s\S]*?)<div class="buttons">/gi
  var itemMatch
  while ((itemMatch = itemRe.exec(html)) !== null) {
    var block = itemMatch[0]
    var magMatch = block.match(/href="(magnet:\?xt=urn:btih:[^"]+)"/i) ||
                   block.match(/data-clipboard-text="(magnet:\?xt=urn:btih:[^"]+)"/i)
    if (!magMatch) continue
    var url = decodeHtml(magMatch[1]).trim()
    var hashM = url.match(/btih:([a-fA-F0-9]{40})/i)
    if (!hashM) continue
    var nameM = block.match(/<span class="name">([^<]*)<\/span>/i)
    var sizeAttr = block.match(/data-size="(\d+)"/i)
    var filesAttr = block.match(/data-files="(\d+)"/i)
    var tags = (block.match(/<span class="tag[^"]*">([^<]+)<\/span>/gi) || []).join(' ')
    add(hashM[1], nameM ? decodeHtml(nameM[1]) : '', sizeAttr && sizeAttr[1], filesAttr && filesAttr[1], tags, url)
  }

  // data-type="magnet" 卡片
  if (!magnets.length) {
    var fullRe = /<div[^>]*data-type="magnet"[^>]*>[\s\S]*?(?=<div[^>]*data-type="magnet"|<\/article>|<div class="modal)/gi
    var bm
    while ((bm = fullRe.exec(html)) !== null) {
      var block = bm[0]
      var hrefM = block.match(/href="(magnet:\?xt=urn:btih:[^"]+)"/i) ||
                  block.match(/data-clipboard-text="(magnet:\?xt=urn:btih:[^"]+)"/i)
      if (!hrefM) continue
      var url = decodeHtml(hrefM[1]).trim()
      var hashM = url.match(/btih:([a-fA-F0-9]{40})/i)
      if (!hashM) continue
      var nameM = block.match(/<span class="name">([^<]*)<\/span>/i)
      var sizeAttr = block.match(/data-size="(\d+)"/i)
      var filesAttr = block.match(/data-files="(\d+)"/i)
      var tags = (block.match(/<span class="tag[^"]*">([^<]+)<\/span>/gi) || []).join(' ')
      add(hashM[1], nameM ? decodeHtml(nameM[1]) : '', sizeAttr && sizeAttr[1], filesAttr && filesAttr[1], tags, url)
    }
  }

  // 兜底：全文 btih
  if (!magnets.length) {
    var re = /magnet:\?xt=urn:btih:([a-fA-F0-9]{40})([^"'<\s]*)/gi
    var mm
    while ((mm = re.exec(html)) !== null) {
      add(mm[1], '', 0, 0, '', decodeHtml('magnet:?xt=urn:btih:' + mm[1] + (mm[2] || '')))
    }
  }
  console.log('parseSiteMagnets: ' + magnets.length)
  return magnets
}

function parseSiteMeta(html, id) {
  html = String(html || '')
  var meta = { id: id }
  var titleM = html.match(/<strong class="current-title">([^<]+)<\/strong>/i) ||
               html.match(/property="og:title"\s+content="([^"]+)"/i) ||
               html.match(/<title>([^<]+)<\/title>/i)
  if (titleM) meta.title = decodeHtml(titleM[1]).replace(/\s*[|\-].*$/, '').trim()
  // 番號: <span class="value">XXX</span> 或 video_codes 链接
  var numM = html.match(/番號:[\s\S]{0,80}?class="value">([^<]+)</i) ||
             html.match(/href="\/video_codes\/[^"]*"[^>]*>\s*([^<]+?)\s*</i) ||
             html.match(/data-clipboard-text="([A-Z0-9][A-Z0-9.\-]{2,})"/i)
  if (numM) meta.number = decodeHtml(numM[1]).trim()
  var coverM = html.match(/class="[^"]*video-cover[^"]*"[^>]*src="([^"]+)"/i) ||
               html.match(/property="og:image"\s+content="([^"]+)"/i) ||
               html.match(/<img[^>]+src="(https:\/\/c0\.jdbstatic\.com\/covers\/[^"]+)"/i)
  if (coverM) meta.cover_url = decodeHtml(coverM[1])
  var scoreM = html.match(/score-stars[\s\S]{0,120}?(\d+\.\d+)/i)
  if (scoreM) meta.score = scoreM[1]
  var dateM = html.match(/日期:[\s\S]{0,60}?class="value">([^<]+)</i) ||
              html.match(/>\s*(\d{4}-\d{2}-\d{2})\s*</)
  if (dateM) meta.release_date = decodeHtml(dateM[1]).trim()
  return meta
}

function guessNumberFromText() {
  var parts = []
  for (var i = 0; i < arguments.length; i++) {
    var s = String(arguments[i] || '')
    if (s) parts.push(s)
  }
  var text = parts.join(' ')
  var m = text.match(/\b([A-Z]{2,10}-\d{2,5})\b/i) ||
          text.match(/\b([A-Z]{2,15}\.\d{4}\.\d{2}\.\d{2})\b/i) ||
          text.match(/\b(FC2-?(?:PPV-?)?\d{6,})\b/i)
  return m ? m[1].toUpperCase() : ''
}

async function fetchSukebeiMagnets(keyword) {
  keyword = String(keyword || '').trim()
  if (!keyword) return []
  var url = 'https://sukebei.nyaa.si/?page=rss&q=' + encodeURIComponent(keyword) + '&c=0_0&f=0'
  console.log('sukebei: ' + keyword)
  try {
    var res = await withTimeout(req(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0',
        'Accept': 'application/rss+xml,application/xml,text/xml,*/*'
      },
      timeout: 6,
      timeoutMs: 6000
    }), 6000, 'sukebei')
    var xml = String(parseRes(res) || '')
    if (!xml) return []
    var items = xml.split(/<item>/i).slice(1)
    var out = []
    var seen = {}
    for (var i = 0; i < items.length && out.length < 12; i++) {
      var item = items[i]
      var hashM = item.match(/<nyaa:infoHash>\s*([a-fA-F0-9]{40})\s*</i) ||
                  item.match(/infoHash>\s*([a-fA-F0-9]{40})\s*</i)
      if (!hashM) continue
      var hash = hashM[1].toLowerCase()
      if (seen[hash]) continue
      seen[hash] = true
      var titleM = item.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>/i) ||
                   item.match(/<title>([^<]+)<\/title>/i)
      var title = titleM ? decodeHtml(titleM[1]).trim() : hash
      if (/^Sukebei/i.test(title)) continue
      var sizeM = item.match(/<nyaa:size>\s*([^<]+)\s*</i)
      var sizeStr = sizeM ? sizeM[1].trim() : ''
      out.push({
        hash: hash,
        name: title,
        size: sizeStr,
        files_count: 0,
        hd: /1080|2160|720|4k|uhd/i.test(title),
        cnsub: /中字|字幕|(-c\b|_c\b|ch\b)/i.test(title),
        magnet_url: magnetUrl(hash, title)
      })
    }
    console.log('sukebei magnets: ' + out.length)
    return out
  } catch (e) {
    console.log('sukebei error: ' + e)
    return []
  }
}


async function fetchBitsearchMagnets(keyword) {
  keyword = String(keyword || '').trim()
  if (!keyword) return []
  var url = 'https://bitsearch.to/search?q=' + encodeURIComponent(keyword) + '&sort=seeders'
  console.log('bitsearch: ' + keyword)
  try {
    var res = await withTimeout(req(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Linux; Android 13) Chrome/120.0.0.0 Mobile Safari/537.36',
        'Accept': 'text/html'
      },
      timeout: 6,
      timeoutMs: 6000
    }), 7000, 'bitsearch')
    var html = String(parseRes(res) || '')
    if (!html) return []
    var out = []
    var seen = {}
    // /torrent/HASH or magnet btih
    var re = /(?:btih:|\/torrent\/)([a-fA-F0-9]{40})/gi
    var titles = html.match(/class="title"[^>]*>[\s\S]*?<a[^>]*>([^<]+)/gi) || []
    var mm
    var idx = 0
    while ((mm = re.exec(html)) !== null) {
      var hash = mm[1].toLowerCase()
      if (seen[hash]) continue
      seen[hash] = true
      var name = keyword + ' #' + (idx + 1)
      // try nearby title
      var slice = html.slice(Math.max(0, mm.index - 400), mm.index + 50)
      var tm = slice.match(/<a[^>]+href="\/torrent\/[^"]+"[^>]*>([^<]{3,120})</i)
      if (tm) name = decodeHtml(tm[1]).trim()
      out.push({
        hash: hash,
        name: name,
        size: 0,
        files_count: 0,
        hd: /1080|2160|720|4k/i.test(name),
        cnsub: /中字|字幕|-c\b/i.test(name),
        magnet_url: magnetUrl(hash, name)
      })
      idx++
      if (out.length >= 10) break
    }
    console.log('bitsearch magnets: ' + out.length)
    return out
  } catch (e) {
    console.log('bitsearch error: ' + e)
    return []
  }
}


function utf8ToBase64(str) {
  try {
    return btoa(unescape(encodeURIComponent(String(str || ''))))
  } catch (e) {
    try { return btoa(String(str || '')) } catch (e2) { return '' }
  }
}

async function fetchExternalHtml(url, referer) {
  var res = await withTimeout(req(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      'Referer': referer || (String(url).split('/').slice(0, 3).join('/') + '/')
    },
    timeout: 6,
    timeoutMs: 6000
  }), 7000, 'ext')
  var html = parseRes(res)
  return typeof html === 'string' ? html : String(html || '')
}

// —— 与 WebHome 相同的外部磁力补充链：SOBT → CILI → CSS ——
var SOBT_HOSTS = ['https://sobt11.vip', 'https://sobt.app', 'https://sobt.me']

async function fetchSobtMagnets(keyword) {
  var kw = String(keyword || '').trim()
  if (!kw) return []
  var wd = utf8ToBase64(kw)
  if (!wd) return []
  console.log('SOBT search: ' + kw)
  for (var i = 0; i < SOBT_HOSTS.length; i++) {
    try {
      var host = SOBT_HOSTS[i]
      var listUrl = host + '/q/' + encodeURIComponent(wd)
      var html = await fetchExternalHtml(listUrl, host + '/')
      if (!html || html.indexOf('/doc/') < 0) continue
      var paths = []
      var re = /href="(\/doc\/[^"]+\.html)"/g
      var mm
      while ((mm = re.exec(html)) !== null) {
        if (paths.indexOf(mm[1]) < 0) paths.push(mm[1])
        if (paths.length >= 6) break
      }
      var out = []
      var seen = {}
      for (var p = 0; p < paths.length; p++) {
        try {
          var docHtml = await fetchExternalHtml(host + paths[p], listUrl)
          var hashM = docHtml.match(/btih:([a-fA-F0-9]{40})/i) ||
                      docHtml.match(/magnet:\?xt=urn:btih:([a-fA-F0-9]{40})/i)
          if (!hashM) continue
          var hash = hashM[1].toLowerCase()
          if (seen[hash]) continue
          seen[hash] = true
          var nameM = docHtml.match(/<title>([^<]+)<\/title>/i)
          var name = nameM ? String(nameM[1]).replace(/\s*[|\-].*$/, '').trim() : (kw + ' #' + (out.length + 1))
          out.push({
            hash: hash,
            name: name,
            size: 0,
            files_count: 0,
            magnet_url: magnetUrl(hash, name)
          })
        } catch (e1) {}
      }
      if (out.length) {
        console.log('SOBT magnets: ' + out.length)
        return out
      }
    } catch (e) {
      console.log('SOBT fail ' + SOBT_HOSTS[i] + ': ' + e)
    }
  }
  return []
}

async function fetchCiliMagnets(keyword) {
  var kw = String(keyword || '').trim()
  if (!kw) return []
  console.log('CILI search: ' + kw)
  var hosts = ['https://www.cili.info', 'https://cili.info']
  for (var i = 0; i < hosts.length; i++) {
    try {
      var host = hosts[i]
      var url = host + '/search?q=' + encodeURIComponent(kw)
      var html = await fetchExternalHtml(url, host + '/')
      if (!html) continue
      var out = []
      var seen = {}
      var re = /magnet:\?xt=urn:btih:([a-fA-F0-9]{40})[^"'<\s]*/gi
      var mm
      while ((mm = re.exec(html)) !== null && out.length < 10) {
        var hash = mm[1].toLowerCase()
        if (seen[hash]) continue
        seen[hash] = true
        out.push({
          hash: hash,
          name: kw + ' #' + (out.length + 1),
          size: 0,
          files_count: 0,
          magnet_url: decodeHtml ? decodeHtml(mm[0]) : mm[0]
        })
      }
      // also hash links
      if (!out.length) {
        var re2 = /\/hash\/([a-fA-F0-9]{40})/gi
        while ((mm = re2.exec(html)) !== null && out.length < 10) {
          var hash = mm[1].toLowerCase()
          if (seen[hash]) continue
          seen[hash] = true
          out.push({ hash: hash, name: kw + ' #' + (out.length + 1), size: 0, files_count: 0, magnet_url: magnetUrl(hash, kw) })
        }
      }
      if (out.length) {
        console.log('CILI magnets: ' + out.length)
        return out
      }
    } catch (e) {
      console.log('CILI fail: ' + e)
    }
  }
  return []
}

async function fetchCssMagnets(keyword) {
  var kw = String(keyword || '').trim()
  if (!kw) return []
  console.log('CSS search: ' + kw)
  var hosts = ['https://cilisousuo.cc', 'https://www.cilisousuo.cc']
  for (var i = 0; i < hosts.length; i++) {
    try {
      var host = hosts[i]
      var url = host + '/search?q=' + encodeURIComponent(kw)
      var html = await fetchExternalHtml(url, host + '/')
      if (!html || html.indexOf('/magnet/') < 0 && html.toLowerCase().indexOf('btih:') < 0) continue
      var out = []
      var seen = {}
      var re = /(?:btih:|\/magnet\/)([a-fA-F0-9]{40})/gi
      var mm
      while ((mm = re.exec(html)) !== null && out.length < 10) {
        var hash = mm[1].toLowerCase()
        if (seen[hash]) continue
        seen[hash] = true
        out.push({
          hash: hash,
          name: kw + ' #' + (out.length + 1),
          size: 0,
          files_count: 0,
          magnet_url: magnetUrl(hash, kw)
        })
      }
      if (out.length) {
        console.log('CSS magnets: ' + out.length)
        return out
      }
    } catch (e) {
      console.log('CSS fail: ' + e)
    }
  }
  return []
}



function extractKeywordForMagnet(number, title, vid) {
  var kw = ''
  if (number) kw = String(number)
  if (!kw && title) kw = String(title)
  if (!kw && vid) kw = String(vid)
  kw = String(kw || '').trim()
  var m = kw.match(/([A-Za-z]{1,15}-?\d{2,6}[A-Za-z]?)/)
  if (m) return m[1]
  m = kw.match(/(\d{5,6}-\d{2,4})/)
  if (m) return m[1]
  m = kw.match(/([A-Za-z]{2,15}\.\d{2,4}\.\d{2}\.\d{2})/)
  if (m) return m[1]
  return kw
}

var SOBT_HOSTS = ['https://sobt11.vip', 'https://sobt.app', 'https://sobt.me']

// 与 javdb-2-2.html 相同：SOBT 列表 → /doc/ 详情取 magnet
async function searchSobtMagnets(keyword) {
  var kw = String(keyword || '').trim()
  if (!kw) return []
  var wd = utf8ToBase64(kw)
  if (!wd) return []
  console.log('SOBT search: ' + kw)
  for (var hi = 0; hi < SOBT_HOSTS.length; hi++) {
    try {
      var host = SOBT_HOSTS[hi]
      var listUrl = host + '/q/' + encodeURIComponent(wd)
      var html = await fetchExternalHtml(listUrl, host + '/')
      if (!html || html.indexOf('/doc/') < 0) continue
      var paths = []
      var re = /href="(\/doc\/[^"]+\.html)"/g
      var m
      while ((m = re.exec(html)) && paths.length < 6) {
        if (paths.indexOf(m[1]) < 0) paths.push(m[1])
      }
      if (!paths.length) continue
      var out = []
      var seen = {}
      for (var pi = 0; pi < paths.length; pi++) {
        try {
          var dhtml = await fetchExternalHtml(host + paths[pi], listUrl)
          if (!dhtml) continue
          var mags = dhtml.match(/magnet:\?xt=urn:btih:[a-fA-F0-9]{40}[^"'\s<>]*/gi) || []
          var title = ''
          var tm = dhtml.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i) || dhtml.match(/<title>([^<]+)<\/title>/i)
          if (tm) title = String(tm[1] || '').replace(/<[^>]+>/g, '').trim()
          for (var mi = 0; mi < mags.length; mi++) {
            var u = mags[mi].replace(/&amp;/g, '&').replace(/["'<>].*$/, '').trim()
            var hm = u.match(/btih:([a-fA-F0-9]{40})/i)
            if (!hm) continue
            var hash = hm[1].toLowerCase()
            if (seen[hash]) continue
            seen[hash] = true
            out.push({
              hash: hash,
              name: title || (kw + ' #' + (out.length + 1)),
              size: 0,
              files_count: 0,
              magnet_url: u.indexOf('magnet:') === 0 ? u : magnetUrl(hash, title || kw)
            })
          }
        } catch (e1) {}
      }
      if (out.length) {
        console.log('SOBT magnets: ' + out.length)
        return out
      }
    } catch (e) {
      console.log('SOBT host fail: ' + e)
    }
  }
  return []
}

// cili.info / 0magnet
async function searchCiliMagnets(keyword) {
  var kw = String(keyword || '').trim()
  if (!kw) return []
  console.log('CILI search: ' + kw)
  var hosts = ['https://cili.info', 'https://0magnet.com', 'https://www.cili.info']
  for (var hi = 0; hi < hosts.length; hi++) {
    try {
      var host = hosts[hi]
      var listUrl = host + '/search?q=' + encodeURIComponent(kw)
      var html = await fetchExternalHtml(listUrl, host + '/')
      if (!html) continue
      var out = []
      var seen = {}
      var re = /magnet:\?xt=urn:btih:([a-fA-F0-9]{40})[^"'\s<>]*/gi
      var m
      while ((m = re.exec(html)) && out.length < 10) {
        var hash = m[1].toLowerCase()
        if (seen[hash]) continue
        seen[hash] = true
        out.push({
          hash: hash,
          name: kw + ' #' + (out.length + 1),
          size: 0,
          files_count: 0,
          magnet_url: decodeHtml ? decodeHtml(m[0]).replace(/["'<>].*$/, '') : m[0]
        })
      }
      if (!out.length) {
        var re2 = /\/hash\/([a-fA-F0-9]{40})/gi
        while ((m = re2.exec(html)) && out.length < 10) {
          var hash = m[1].toLowerCase()
          if (seen[hash]) continue
          seen[hash] = true
          out.push({ hash: hash, name: kw + ' #' + (out.length + 1), size: 0, files_count: 0, magnet_url: magnetUrl(hash, kw) })
        }
      }
      if (out.length) {
        console.log('CILI magnets: ' + out.length)
        return out
      }
    } catch (e) {
      console.log('CILI fail: ' + e)
    }
  }
  return []
}

// cilisousuo.cc
async function searchCssMagnets(keyword) {
  var kw = String(keyword || '').trim()
  if (!kw) return []
  console.log('CSS search: ' + kw)
  var hosts = ['https://cilisousuo.cc', 'https://www.cilisousuo.cc']
  for (var hi = 0; hi < hosts.length; hi++) {
    try {
      var host = hosts[hi]
      var listUrl = host + '/search?q=' + encodeURIComponent(kw)
      var html = await fetchExternalHtml(listUrl, host + '/')
      if (!html) continue
      var paths = []
      var re = /href="(\/magnet\/[^"]+)"/g
      var m
      while ((m = re.exec(html)) && paths.length < 6) {
        if (paths.indexOf(m[1]) < 0) paths.push(m[1])
      }
      var out = []
      var seen = {}
      // list page magnets
      var reM = /(?:btih:|\/magnet\/)([a-fA-F0-9]{40})/gi
      while ((m = reM.exec(html)) && out.length < 10) {
        var hash = m[1].toLowerCase()
        if (seen[hash]) continue
        seen[hash] = true
        out.push({ hash: hash, name: kw + ' #' + (out.length + 1), size: 0, files_count: 0, magnet_url: magnetUrl(hash, kw) })
      }
      // detail pages if needed
      for (var pi = 0; pi < paths.length && out.length < 10; pi++) {
        try {
          var dhtml = await fetchExternalHtml(host + paths[pi], listUrl)
          var mags = (dhtml || '').match(/magnet:\?xt=urn:btih:[a-fA-F0-9]{40}[^"'\s<>]*/gi) || []
          for (var mi = 0; mi < mags.length; mi++) {
            var u = mags[mi].replace(/&amp;/g, '&').replace(/["'<>].*$/, '').trim()
            var hm = u.match(/btih:([a-fA-F0-9]{40})/i)
            if (!hm) continue
            var hash = hm[1].toLowerCase()
            if (seen[hash]) continue
            seen[hash] = true
            out.push({ hash: hash, name: kw + ' #' + (out.length + 1), size: 0, files_count: 0, magnet_url: u })
          }
        } catch (e1) {}
      }
      if (out.length) {
        console.log('CSS magnets: ' + out.length)
        return out
      }
    } catch (e) {
      console.log('CSS fail: ' + e)
    }
  }
  return []
}

async function searchSukebeiMagnets(keyword) {
  var kw = String(keyword || '').trim()
  if (!kw) return []
  console.log('sukebei search: ' + kw)
  try {
    var su = 'https://sukebei.nyaa.si/?page=rss&q=' + encodeURIComponent(kw) + '&c=0_0&f=0'
    var xml = await fetchExternalHtml(su, 'https://sukebei.nyaa.si/')
    if (!xml) return []
    var items = xml.split(/<item>/i).slice(1)
    var out = []
    var seen = {}
    for (var i = 0; i < items.length && out.length < 10; i++) {
      var item = items[i]
      var hashM = item.match(/<nyaa:infoHash>\s*([a-fA-F0-9]{40})\s*</i) ||
                  item.match(/infoHash>\s*([a-fA-F0-9]{40})\s*</i)
      if (!hashM) continue
      var hash = hashM[1].toLowerCase()
      if (seen[hash]) continue
      seen[hash] = true
      var titleM = item.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>/i) ||
                   item.match(/<title>([^<]+)<\/title>/i)
      var name = titleM ? String(titleM[1]).trim() : hash
      if (/^Sukebei/i.test(name)) continue
      out.push({ hash: hash, name: name, size: 0, files_count: 0, magnet_url: magnetUrl(hash, name) })
    }
    console.log('sukebei magnets: ' + out.length)
    return out
  } catch (e) {
    console.log('sukebei fail: ' + e)
    return []
  }
}

// 与 WebHome javdb-2-2 一致：官网 → SOBT → CILI → CSS → Sukebei
async function collectMagnets(id, number, title, opt) {
  opt = opt || {}
  var magnets = []
  var seen = {}
  var meta = {}
  var code = number || extractKeywordForMagnet(number, title, id) || ''

  function pushList(list) {
    list = sortMagnets(list || [])
    for (var i = 0; i < list.length; i++) {
      var m = list[i] || {}
      var hash = String(m.hash || '').trim().toLowerCase()
      if (!hash) {
        var u = String(m.magnet_url || m.url || '')
        var hm = u.match(/btih:([a-fA-F0-9]{40})/i)
        if (hm) hash = hm[1].toLowerCase()
      }
      if (!hash || hash.length < 32 || seen[hash]) continue
      seen[hash] = true
      var murl = m.magnet_url || m.url || magnetUrl(hash, m.name || m.title || '')
      magnets.push(magnetLabel(m, magnets.length) + '$' + murl)
    }
  }

  console.log('collectMagnets id=' + id + ' code=' + code)

  // 1) 官网详情（有码/欧美不需登录）
  try {
    var host = 'https://javdb581.com'
    var url = host + '/v/' + encodeURIComponent(id)
    console.log('site req ' + url)
    var html = await fetchExternalHtml(url, host + '/')
    console.log('site html len=' + (html ? html.length : 0))
    if (html && html.length > 500 && !/just a moment|cf-browser-verification|challenge-platform/i.test(html)) {
      pushList(parseSiteMagnets(html))
      meta = parseSiteMeta(html, id) || {}
      if (meta.number) code = code || meta.number
      if (meta.title) title = title || meta.title
    }
  } catch (e) {
    console.log('site fail: ' + e)
  }
  if (magnets.length) {
    console.log('collect done site magnets=' + magnets.length)
    return { magnets: magnets, number: code, title: title || '', meta: meta, html: '' }
  }

  // 2) 外部补充链（与 HTML supplementWithSobt 相同顺序）
  var kw = extractKeywordForMagnet(code, title, id)
  if (kw) {
    pushList(await searchSobtMagnets(kw))
    if (!magnets.length) pushList(await searchCiliMagnets(kw))
    if (!magnets.length) pushList(await searchCssMagnets(kw))
    if (!magnets.length) pushList(await searchSukebeiMagnets(kw))
  }

  console.log('collect done magnets=' + magnets.length)
  return { magnets: magnets, number: code || kw || '', title: title || '', meta: meta, html: '' }
}









function normalizeCover(url, id) {
  url = String(url || '').replace(/&amp;/g, '&').trim()
  if (url) {
    if (url.indexOf('//') === 0) url = 'https:' + url
    url = url.replace(/^https?:\/\/[^/]+\/rhe951l4q/i, 'https://c0.jdbstatic.com')
    url = url.replace('/small_covers/', '/covers/')
    url = url.replace(/@Referer=.*$/, '')
    return url
  }
  if (id && String(id).length >= 2) {
    var sid = String(id)
    var prefix = sid.substring(0, 2).toLowerCase()
    return CDN_BASE + '/' + prefix + '/' + sid + '.jpg'
  }
  return ''
}

// 公共 tracker，加快磁力找源
var TRACKERS = [
  'udp://tracker.opentrackr.org:1337/announce',
  'udp://open.tracker.cl:1337/announce',
  'udp://tracker.openbittorrent.com:6969/announce',
  'udp://open.stealth.si:80/announce',
  'udp://tracker.torrent.eu.org:451/announce',
  'udp://exodus.desync.com:6969/announce',
  'udp://tracker.moeking.me:6969/announce',
  'udp://explodie.org:6969/announce',
  'udp://tracker1.bt.moack.co.kr:80/announce',
  'udp://tracker.tiny-vps.com:6969/announce',
  'http://tracker.openbittorrent.com:80/announce',
  'http://tracker.opentrackr.org:1337/announce'
]

function magnetUrl(hash, name) {
  hash = String(hash || '').trim().replace(/^magnet:\?xt=urn:btih:/i, '')
  if (!hash) return ''
  var url = 'magnet:?xt=urn:btih:' + hash
  if (name) url += '&dn=' + encodeURIComponent(String(name))
  for (var i = 0; i < TRACKERS.length; i++) {
    url += '&tr=' + encodeURIComponent(TRACKERS[i])
  }
  return url
}

function sortMagnets(list) {
  return (list || []).slice().sort(function (a, b) {
    a = a || {}; b = b || {}
    function score(m) {
      var s = 0
      var fc = Number(m.files_count || 0)
      var name = String(m.name || '').toLowerCase()
      if (fc === 1) s += 100
      else if (fc > 0 && fc <= 3) s += 40
      if (/\.mp4|\.mkv|\.avi/.test(name)) s += 30
      if (m.cnsub || m.has_cnsub || m.is_subtitle) s += 20
      if (m.hd) s += 10
      var sz = Number(m.size || 0)
      if (sz > 0 && sz < 2048) s += 5
      return s
    }
    return score(b) - score(a)
  })
}

function magnetLabel(m, i) {
  m = m || {}
  var label = String(m.name || m.title || ('#' + (i + 1))).trim()
  var tags = []
  var fc = Number(m.files_count || 0)
  if (fc === 1) tags.push('单文件')
  else if (fc > 1) tags.push(fc + '文件')
  if (m.cnsub || m.has_cnsub || m.is_subtitle) tags.push('中字')
  if (m.hd) tags.push('HD')
  var size = formatSize(m.size)
  if (size) tags.push(size)
  if (tags.length) label = label + ' [' + tags.join('/') + ']'
  var prefix = (fc === 1 || /\.mp4|\.mkv/i.test(label)) ? '★ ' : ''
  return prefix + label
}

function mapMovie(x) {
  x = x || {}
  var id = String(x.id || '')
  var number = String(x.number || '').trim()
  var title = String(x.title || x.origin_title || number || id).trim()
  var name
  if (number && title && title !== number && title.indexOf(number) !== 0) name = number + ' ' + title
  else if (number) name = number + (title && title !== number ? (' ' + title) : '')
  else name = title || id
  name = name.replace(/\s+/g, ' ').trim()
  var cover = normalizeCover(x.cover_url || x.thumb_url || '', id)
  var remarks = []
  if (x.score || x.rate) remarks.push(String(x.score || x.rate))
  if (x.release_date) remarks.push(String(x.release_date))
  if (x.magnets_count) remarks.push('磁' + x.magnets_count)
  if (x.can_play) remarks.push('可播')
  // 番号写入 id（客户端可能过滤 @@，改用 __）
  var vodId = id
  if (number) vodId = id + '__' + number.replace(/\s+/g, '')
  return {
    vod_id: vodId,
    vod_name: name,
    vod_pic: cover,
    vod_remarks: remarks.join(' · ')
  }
}

function splitVodId(raw) {
  raw = String(raw || '')
  // 兼容 @@ 与 __ 两种分隔
  var idx = raw.indexOf('__')
  if (idx < 0) idx = raw.indexOf('@@')
  if (idx < 0) {
    // 整个 id 本身就是番号
    var maybe = guessNumberFromText(raw)
    if (maybe && maybe === raw.toUpperCase()) return { id: raw, number: maybe }
    return { id: raw, number: '' }
  }
  return { id: raw.slice(0, idx), number: raw.slice(idx + 2) }
}

function mapActor(x) {
  x = x || {}
  var id = String(x.id || '')
  var name = String(x.name_zht || x.name || id).trim()
  var raw = String(x.avatar_url || x.cover_url || '').trim()
  var cover = ''
  if (raw) {
    cover = raw.replace(/&amp;/g, '&')
    if (cover.indexOf('//') === 0) cover = 'https:' + cover
    cover = cover.replace(/^https?:\/\/[^/]+\/rhe951l4q/i, 'https://c0.jdbstatic.com')
    cover = cover.replace('/covers/', '/avatars/')
    cover = cover.replace(/@Referer=.*$/, '')
  }
  if (!cover && id.length >= 2) {
    cover = 'https://c0.jdbstatic.com/avatars/' + id.substring(0, 2).toLowerCase() + '/' + id + '.jpg'
  }
  var remarks = []
  if (x.videos_count) remarks.push('作品 ' + x.videos_count)
  if (x.other_name) remarks.push(String(x.other_name).split(',')[0])
  // type:1 / folder 让支持二级的客户端把点击交给 category(tid)
  return {
    vod_id: 'actor_' + id,
    vod_name: name,
    vod_pic: cover,
    vod_remarks: remarks.join(' · '),
    type: 1,
    folder: true,
    vod_tag: 'folder'
  }
}

function formatSize(v) {
  if (v === undefined || v === null || v === '') return ''
  if (typeof v === 'string' && /[KMGTkmgt]/.test(v)) return v
  var n = Number(v)
  if (!isFinite(n) || n <= 0) return String(v)
  if (n < 1024 * 1024) {
    if (n >= 1024) return (n / 1024).toFixed(1).replace(/\.0$/, '') + ' GB'
    return n + ' MB'
  }
  var u = ['B', 'KB', 'MB', 'GB', 'TB'], i = 0
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++ }
  return (i === 0 ? n : n.toFixed(1).replace(/\.0$/, '')) + ' ' + u[i]
}

// ========== T3 接口 ==========
async function init(cfg) {
  return JSON.stringify({ code: 0, msg: 'success' })
}

async function home(filter) {
  var classes = [
    { type_id: 'hot', type_name: '热播' },
    { type_id: 'censored', type_name: '有码' },
    { type_id: 'uncensored', type_name: '无码' },
    { type_id: 'western', type_name: '欧美' },
    { type_id: 'fc2', type_name: 'FC2' },
    { type_id: 'anime', type_name: '动漫' },
    { type_id: 'actors', type_name: '演员' }
  ]
  return JSON.stringify({ class: classes })
}

async function homeVod() {
  try {
    var data = await apiRequest('/api/v1/movies/recommend', { page: 1, limit: PAGE_SIZE })
    var movies = (data && data.movies) || data || []
    if (!Array.isArray(movies)) movies = []
    var list = movies.map(mapMovie)
    console.log('homeVod: ' + list.length)
    return JSON.stringify({ list: list })
  } catch (e) {
    console.log('homeVod error: ' + e)
    return JSON.stringify({ list: [] })
  }
}

async function category(tid, pg, filter, extend) {
  try {
    var page = parseInt(pg) || 1
    var typeMap = {
      hot: null,
      censored: '0',
      uncensored: '1',
      western: '2',
      fc2: '3',
      anime: '4'
    }

    // 点某个演员后：tid = actor_xxx → 返回该演员作品（卡片列表）
    if (String(tid).indexOf('actor_') === 0) {
      var actorId = String(tid).replace(/^actor_/, '')
      console.log('category actor works: ' + actorId + ' page ' + page)
      var md = await apiRequest('/api/v1/movies/tags', {
        filter_by: '0:a:' + actorId + ':',
        sort_by: 'release',
        order_by: 'desc',
        page: page,
        limit: PAGE_SIZE
      })
      var works = (md && md.movies) || []
      if (!Array.isArray(works)) works = []
      var workList = works.map(mapMovie)
      console.log('actor works count: ' + workList.length)
      return JSON.stringify({
        list: workList,
        page: page,
        pagecount: workList.length >= PAGE_SIZE ? page + 1 : page,
        total: workList.length > 0 ? page * PAGE_SIZE + 1 : 0
      })
    }

    // 演员分类：演员卡片列表
    if (tid === 'actors') {
      var actorList = []
      if (page === 1) {
        var adata = await apiRequest('/api/v1/actors/recommend', { page: 1 })
        adata = adata || {}
        var seen = {}
        var groups = ['recommend_actors', 'monthly_actors', 'new_actors']
        for (var g = 0; g < groups.length; g++) {
          var arr = adata[groups[g]] || []
          for (var i = 0; i < arr.length; i++) {
            var a = mapActor(arr[i])
            if (!a.vod_id || seen[a.vod_id]) continue
            seen[a.vod_id] = true
            actorList.push(a)
          }
        }
      } else {
        var adata2 = await apiRequest('/api/v1/actors', { page: page, limit: PAGE_SIZE, type: '0' })
        var arr2 = (adata2 && adata2.actors) || []
        actorList = arr2.map(mapActor)
      }
      console.log('category actors page ' + page + ': ' + actorList.length)
      return JSON.stringify({
        list: actorList,
        page: page,
        pagecount: actorList.length >= 10 ? page + 1 : page,
        total: actorList.length > 0 ? page * PAGE_SIZE + 1 : 0
      })
    }

    var list = []
    if (!tid || tid === 'hot') {
      var data = await apiRequest('/api/v1/movies/recommend', { page: page, limit: PAGE_SIZE })
      list = ((data && data.movies) || data || [])
    } else {
      var params = {
        page: page,
        limit: PAGE_SIZE,
        type: typeMap[tid] != null ? typeMap[tid] : 'all',
        filter_by: 'all',
        sort_by: 'release'
      }
      var data2 = await apiRequest('/api/v1/movies/latest', params)
      list = ((data2 && data2.movies) || data2 || [])
    }
    if (!Array.isArray(list)) list = []
    var vodList = list.map(mapMovie)
    console.log('category ' + tid + ' page ' + page + ': ' + vodList.length)
    return JSON.stringify({
      list: vodList,
      page: page,
      pagecount: vodList.length >= PAGE_SIZE ? page + 1 : page,
      total: vodList.length > 0 ? page * PAGE_SIZE + 1 : 0
    })
  } catch (e) {
    console.log('category error: ' + e)
    return JSON.stringify({ list: [], page: 1, pagecount: 1, total: 0 })
  }
}

async function detail(ids) {
  try {
    var id = Array.isArray(ids) ? ids[0] : ids
    console.log('detail: ' + id)
    var idParts = splitVodId(id)
    id = idParts.id
    var presetNumber = idParts.number || ''
    console.log('detail id=' + id + ' number=' + presetNumber)

    // 演员 → 作品列表（以选集形式展示，每一集是一部作品）
    if (String(id).indexOf('actor_') === 0) {
      var actorId = String(id).replace(/^actor_/, '')
      var actorInfo = {}
      try {
        var ad = await apiRequest('/api/v1/actors/' + encodeURIComponent(actorId), {})
        actorInfo = (ad && ad.actor) || ad || {}
      } catch (_e) {}
      var actorName = String(actorInfo.name_zht || actorInfo.name || actorId).trim()
      var actorCover = ''
      var rawAvatar = String(actorInfo.avatar_url || '').trim()
      if (rawAvatar) {
        actorCover = rawAvatar.replace(/^https?:\/\/[^/]+\/rhe951l4q/i, 'https://c0.jdbstatic.com')
        actorCover = actorCover.replace('/covers/', '/avatars/')
      }
      if (!actorCover && actorId.length >= 2) {
        actorCover = 'https://c0.jdbstatic.com/avatars/' + actorId.substring(0, 2).toLowerCase() + '/' + actorId + '.jpg'
      }

      // 分页拉取作品列表
      var movies = []
      var maxPage = 2
      for (var p = 1; p <= maxPage; p++) {
        try {
          var md = await apiRequest('/api/v1/movies/tags', {
            filter_by: '0:a:' + actorId + ':',
            sort_by: 'release',
            order_by: 'desc',
            page: p,
            limit: PAGE_SIZE
          })
          var arr = (md && md.movies) || []
          if (!arr.length) break
          movies = movies.concat(arr)
          if (arr.length < PAGE_SIZE) break
        } catch (_me) {
          console.log('actor works page ' + p + ' error: ' + _me)
          break
        }
      }

      // 每一部作品作为一集：名称$movie:id
      // 用户在选集列表里看到作品名，点选后 play() 自动取磁链
      var playUrls = []
      for (var i = 0; i < movies.length; i++) {
        var m = movies[i] || {}
        var mid = String(m.id || '')
        if (!mid) continue
        var num = String(m.number || '').trim()
        var title = String(m.title || m.origin_title || '').trim()
        var label = num ? (num + ' ' + title) : (title || mid)
        // 去掉会破坏 T3 分隔符的字符
        label = label.replace(/\$/g, ' ').replace(/#/g, ' ').trim()
        if (!label) label = mid
        playUrls.push(label + '$movie:' + mid)
      }
      if (playUrls.length === 0) {
        playUrls.push('暂无作品$')
      }

      var vod = {
        vod_id: id,
        vod_name: actorName + ' 的作品',
        vod_pic: actorCover,
        vod_remarks: '共 ' + playUrls.length + ' 部',
        vod_year: '',
        vod_area: '',
        vod_actor: actorName,
        vod_director: '',
        vod_content: (actorInfo.other_name ? ('又名：' + actorInfo.other_name + '\\n') : '') + '共 ' + movies.length + ' 部作品，请在下方选集中选择',
        vod_play_from: '作品列表',
        vod_play_url: playUrls.join('#')
      }
      console.log('actor ' + actorId + ' works: ' + playUrls.length)
      return JSON.stringify({ list: [vod] })
    }

    // 详情：取磁链（req timeout 5）
    var number = presetNumber || guessNumberFromText(String(id)) || ''
    var title = number || String(id)
    var name = number || String(id)
    var cover = ''
    if (String(id).length >= 2) {
      cover = CDN_BASE + '/' + String(id).substring(0, 2).toLowerCase() + '/' + id + '.jpg'
    }
    var magnets = []
    try {
      var collected = await collectMagnets(id, number, title, {})
      magnets = collected.magnets || []
      if (collected.number) number = collected.number
      if (collected.title) {
        title = collected.title
        name = (number && title !== number) ? (number + ' ' + title) : (number || title)
      }
      if (collected.meta && collected.meta.cover_url) {
        cover = normalizeCover(collected.meta.cover_url, id) || cover
      }
    } catch (e) {
      console.log('detail collect: ' + e)
    }
    if (!magnets.length) {
      magnets = ['暂无磁链$']
    }
    var vod = {
      vod_id: id + (number ? ('__' + number) : ''),
      vod_name: name,
      vod_pic: cover,
      vod_remarks: number || '',
      vod_year: '',
      vod_area: '',
      vod_actor: '',
      vod_director: '',
      vod_content: number
        ? ('番号：' + number + '\n' + (magnets[0] === '暂无磁链$' ? '未获取到磁链' : ('磁链 ' + magnets.length + ' 条')))
        : '',
      vod_play_from: 'JAVDB磁力',
      vod_play_url: magnets.join('#')
    }
    return JSON.stringify({ list: [vod] })
  } catch (e) {
    console.log('detail error: ' + e)
    return JSON.stringify({ list: [] })
  }
}

async function play(flag, id, vipFlags) {
  try {
    console.log('play: ' + id)
    var playId = String(id || '')

    // 演员作品入口：movie:影片ID → 取第一条磁链播放
    if (playId.indexOf('movie:') === 0) {
      var midRaw = playId.replace(/^movie:/, '')
      var midParts = splitVodId(midRaw)
      try {
        var collected = await collectMagnets(midParts.id, midParts.number || '', '', {})
        if (collected.magnets && collected.magnets.length) {
          var first = collected.magnets[0]
          if (first.indexOf('暂无') === 0) {
            return JSON.stringify({ url: '', message: '暂无磁链' })
          }
          var parts = String(first).split('$')
          var u = parts.slice(1).join('$')
          if (u) {
            return JSON.stringify({
              parse: 0,
              url: u,
              header: JSON.stringify({ 'User-Agent': 'Mozilla/5.0' })
            })
          }
        }
      } catch (e) {
        console.log('play collect: ' + e)
      }
      return JSON.stringify({ url: '', message: '暂无磁链或网络超时' })
    }

    if (playId.indexOf('magnet:') === 0) {
      var raw = playId
      var hm = raw.match(/btih:([a-fA-F0-9]{40})/i)
      if (hm && /^0+$/.test(hm[1])) {
        return JSON.stringify({ url: '', message: '暂无磁链' })
      }
      if (hm && raw.indexOf('&tr=') < 0) {
        raw = magnetUrl(hm[1], '')
      }
      return JSON.stringify({
        parse: 0,
        url: raw,
        header: JSON.stringify({ 'User-Agent': 'Mozilla/5.0' })
      })
    }
    return JSON.stringify({
      url: playId,
      header: JSON.stringify({ 'User-Agent': 'Mozilla/5.0' })
    })
  } catch (e) {
    console.log('play error: ' + e)
    return JSON.stringify({ url: '' })
  }
}

async function search(wd, quick, pg) {
  try {
    if (!wd) return JSON.stringify({ list: [] })
    var page = parseInt(pg) || 1
    console.log('search: ' + wd + ' page ' + page)
    var data = await apiRequest('/api/v2/search', {
      q: wd,
      page: page,
      type: 'movie',
      movie_type: 'all',
      movie_sort_by: 'relevance',
      movie_filter_by: 'all'
    })
    var movies = (data && data.movies) || []
    if (!Array.isArray(movies)) movies = []
    var list = movies.map(mapMovie)
    console.log('search result: ' + list.length)
    return JSON.stringify({ list: list })
  } catch (e) {
    console.log('search error: ' + e)
    return JSON.stringify({ list: [] })
  }
}

export function __jsEvalReturn() {
  return {
    init: init,
    home: home,
    homeVod: homeVod,
    category: category,
    detail: detail,
    play: play,
    search: search
  }
}
