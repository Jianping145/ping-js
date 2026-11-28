// ==UserScript==
// @name         Supjav
// @namespace    gmspider
// @version      2026.11.28.10
// @description  Supjav GMSpider (分线路增强: VAS/ST/VOE/EVS 差异化处理)
// @author       Luomo (refactored by Minis, fixed by Kimi & AI)
// @match        https://supjav.com/*
// @match        https://*.supjav.com/*
// @match        https://lk1.supremejav.com/*
// @match        https://*.supremejav.com/*
// @match        https://streamtape.com/*
// @match        https://*.streamtape.com/*
// @match        https://*.tapecontent.net/*
// @match        https://voe.sx/*
// @match        https://*.voe.sx/*
// @match        https://*.voeunblock.com/*
// @match        https://*.voeunbl0ck.com/*
// @match        https://*.turbovidhls.com/*
// @match        https://*.turboviplay.com/*
// @match        https://*.emturbovid.com/*
// @require      https://cdn.jsdelivr.net/npm/jquery@3.7.1/dist/jquery.slim.min.js
// @grant        GM_cookie
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// ==/UserScript==
console.log(JSON.stringify(GM_info));
(function () {
    const GMSpiderArgs = {};
    if (typeof GmSpiderInject !== 'undefined') {
        let args = JSON.parse(GmSpiderInject.GetSpiderArgs());
        GMSpiderArgs.fName = args.shift();
        GMSpiderArgs.fArgs = args;
    } else {
        GMSpiderArgs.fName = "homeContent";
        GMSpiderArgs.fArgs = ["tag"];
    }
    Object.freeze(GMSpiderArgs);

    let cf_clearance = null;

    function initCfClearance() {
        if (cf_clearance) return;
        try {
            GM_cookie.list({name: "cf_clearance"}, function (cookies, error) {
                if (!error && cookies?.length > 0) {
                    cf_clearance = cookies[0].value;
                    localStorage.setItem("cf_clearance", cf_clearance);
                } else {
                    const cached = localStorage.getItem("cf_clearance");
                    if (cached) cf_clearance = cached;
                }
            });
        } catch (e) {
            const cached = localStorage.getItem("cf_clearance");
            if (cached) cf_clearance = cached;
        }
    }

    function formatImgUrl(url) {
        initCfClearance();
        if (!url) return "";
        if (cf_clearance) {
            return url + "@User-Agent=" + encodeURIComponent(navigator.userAgent) +
                "@Cookie=cf_clearance=" + encodeURIComponent(cf_clearance);
        }
        return url;
    }

    function detectCloudflare() {
        const cfSelectors = [
            ".loading-verifying", "#challenge-form", ".cf-browser-verification",
            "#cf-please-wait", ".cf-challenge-running", "[data-translate='checking_browser']",
            ".cf-wrapper", "#challenge-error-title", ".cf-challenge-body", "#cf-challenge-running"
        ];
        const hasCF = cfSelectors.some(s => $(s).length > 0);
        const title = document.title.toLowerCase();
        const isCFTitle = title.includes("cloudflare") || title.includes("checking") ||
            title.includes("verify") || title.includes("attention required") ||
            title.includes("please wait") || title.includes("just a moment");
        const bodyText = document.body?.innerText?.trim() || "";
        const isEmptyBody = bodyText.length < 200;
        const hasContent = $(".post, .video-item, .card-video, .thumbnail").length > 0;
        return (hasCF || isCFTitle || (isEmptyBody && !hasContent)) && !hasContent;
    }

    function clearAds() {
        try {
            $(".movv-ad, .play-ad, #lcb, .adsbox, .ad-overlay, .live-box, [id*='live'], [class*='lovenube'], .popup-ad, .pop-under, .banner-ad, .play-overlay").remove();
            // 透明全屏遮罩（EVS 常见）
            $("div, section, aside").each(function () {
                const s = this.getAttribute("style") || "";
                if (/position\s*:\s*fixed/i.test(s) && /z-index\s*:\s*\d{4,}/i.test(s)) {
                    const op = parseFloat((s.match(/opacity\s*:\s*([\d.]+)/i) || [])[1] || "1");
                    if (op < 0.15) this.remove();
                }
            });
            $("iframe").each(function () {
                const src = (this.src || "").toLowerCase();
                if (!src) return;
                if (src.indexOf("ad") !== -1 || src.indexOf("popup") !== -1 ||
                    src.indexOf("prebid") !== -1 || src.indexOf("doubleclick") !== -1 ||
                    src.indexOf("exoclick") !== -1 || src.indexOf("lovenube") !== -1 ||
                    src.indexOf("tsyndicate") !== -1 || src.indexOf("magsrv") !== -1) {
                    $(this).remove();
                }
            });
        } catch (e) {}
    }

    function getServerButtons() {
        let $btns = $(".video-wrap .cd-server:first a.btn-server, .video-wrap .cd-server:first .btn-server");
        if ($btns.length === 0) $btns = $(".video-wrap a.btn-server, .video-wrap .btn-server");
        if ($btns.length === 0) $btns = $("a.btn-server, .btn-server, .server-btn");
        $btns = $btns.filter(function () {
            const t = ($(this).text() || "").trim().toUpperCase();
            return t && !t.includes("RG") && !t.includes("K2S") && !t.includes("DOWNLOAD");
        });
        return $btns;
    }

    function findTargetButton(flag, serverIdx) {
        const list = getServerButtons().toArray();
        if (list.length === 0) return null;
        const name = (flag || "").toString().trim().toUpperCase();
        if (name) {
            for (let i = 0; i < list.length; i++) {
                const t = (list[i].textContent || list[i].innerText || "").trim().toUpperCase();
                if (t === name || t.indexOf(name) !== -1) return list[i];
            }
        }
        const idx = Math.min(Math.max(0, serverIdx | 0), list.length - 1);
        return list[idx];
    }

    function classifyServer(flag, dataLink) {
        const n = String(flag || "").toUpperCase();
        if (/ST|STREAMTAPE/.test(n)) return "ST";
        if (/VOE/.test(n)) return "VOE";
        if (/EVS/.test(n)) return "EVS";
        if (/VAS/.test(n)) return "VAS";
        if (/LUC/.test(n)) return "LUC";
        if (/FST|TV/.test(n)) return "FST";
        return "OTHER";
    }

    function buildSupremeGateway(dataLink) {
        const token = String(dataLink || "").trim();
        if (!token) return null;
        if (/^https?:\/\//i.test(token)) {
            try {
                const u = new URL(token);
                if (/supremejav\.com$/i.test(u.hostname) && u.pathname.indexOf("supjav.php") !== -1) {
                    return { gateway: token, referer: token, token: u.searchParams.get("c") || "" };
                }
            } catch (e) {}
        }
        const reversed = token.split("").reverse().join("");
        const gateway = "https://lk1.supremejav.com/supjav.php?c=" + encodeURIComponent(reversed);
        const referer = "https://lk1.supremejav.com/supjav.php?l=" + encodeURIComponent(token);
        return { gateway, referer, token };
    }

    function isPlayerFrameSrc(src) {
        if (!src) return false;
        const s = src.toLowerCase();
        return /streamtape|tapecontent|voe\.sx|voeunblock|voeunbl0ck|voe-network|turbovid|emturbovid|turboviplay|supremejav|97bf1|cloudwindow|cdn-centaurus|linkofnyz|cloudatacdn/.test(s);
    }

    function isAdFrameSrc(src) {
        if (!src) return false;
        const s = src.toLowerCase();
        return /doubleclick|exoclick|prebid|lovenube|tsyndicate|magsrv|popads|adsterra|trafficjunky|juicyads|ad[-_]?cdn|banner/.test(s);
    }

    function collectPlayerIframes() {
        const out = [];
        document.querySelectorAll("iframe").forEach(function (f) {
            const src = f.src || f.getAttribute("src") || "";
            if (isPlayerFrameSrc(src) && !isAdFrameSrc(src)) out.push(src);
        });
        return out;
    }

    function tryClickStreamtapePlay() {
        try {
            const overlay = document.querySelector(".play-overlay, .playbutton, #play, .plyr__control--overlaid");
            if (overlay) overlay.click();
            const v = document.querySelector("#mainvideo, video");
            if (v) {
                v.muted = true;
                try { v.play(); } catch (e) {}
            }
            // Streamtape 页面常见 #botlink 文本里藏真实 get_video
            const bot = document.getElementById("botlink");
            if (bot && bot.textContent) {
                const t = bot.textContent.trim();
                if (/get_video/i.test(t)) return t.startsWith("//") ? "https:" + t : t;
            }
        } catch (e) {}
        return null;
    }

    function loadGatewayInPage(gateway) {
        try {
            let frame = document.getElementById("gmspider-supjav-player");
            if (!frame) {
                frame = document.createElement("iframe");
                frame.id = "gmspider-supjav-player";
                frame.setAttribute("allowfullscreen", "true");
                frame.setAttribute("allow", "autoplay; fullscreen");
                frame.style.cssText = "position:fixed;left:0;top:0;width:100%;height:100%;z-index:2147483646;border:0;background:#000;";
                document.body.appendChild(frame);
            }
            try { frame.contentWindow.location.replace(gateway); }
            catch (e) { frame.src = gateway; }
            return frame;
        } catch (e) {
            try { location.href = gateway; } catch (e2) {}
            return null;
        }
    }

    function waitForPlayerSignals(timeoutMs, serverType) {
        return new Promise(function (resolve) {
            const start = Date.now();
            let lastIframe = "";
            const tick = function () {
                clearAds();
                if (serverType === "ST") {
                    const st = tryClickStreamtapePlay();
                    if (st) { resolve({ kind: "st_get_video", url: st }); return; }
                }
                const iframes = collectPlayerIframes();
                if (iframes.length) {
                    lastIframe = iframes[iframes.length - 1];
                }
                // video 标签已有真实 src
                const videos = document.querySelectorAll("video");
                for (let i = 0; i < videos.length; i++) {
                    const vs = videos[i].currentSrc || videos[i].src || "";
                    if (vs && /^https?:/i.test(vs) && !isAdFrameSrc(vs) &&
                        (/\.m3u8|\.mp4|get_video|tapecontent|turbovid|voe|97bf1|cloudwindow/i.test(vs))) {
                        resolve({ kind: "video_src", url: vs });
                        return;
                    }
                }
                if (Date.now() - start >= timeoutMs) {
                    resolve(lastIframe ? { kind: "iframe", url: lastIframe } : null);
                    return;
                }
                setTimeout(tick, 400);
            };
            tick();
        });
    }

    function parseItems($boxes) {
        const list = [];
        $boxes.each(function () {
            const $box = $(this);
            const $a = $box.find(".img, a").first();
            const href = $a.attr("href");
            if (!href) return;
            const url = new URL(href, location.origin);
            const slug = url.pathname.split('/').filter(Boolean).pop();
            const title = $a.attr("title") || $box.find(".title, h3, h4").first().text().trim();
            const pic = formatImgUrl($box.find("img").data("original") || $box.find("img").attr("src"));
            const remarks = $box.find(".date, .time").first().text().trim();
            const year = $box.find(".meta").children().remove().end().text().trim() ||
                $box.find(".year, .duration").first().text().trim();
            if (title && slug) {
                list.push({vod_id: slug, vod_name: title, vod_pic: pic, vod_remarks: remarks, vod_year: year});
            }
        });
        return list;
    }

    function getPageCount() {
        const txt = $(".pagination li").not(".next-page").last().text().trim();
        const n = parseInt(txt.replace(/[^0-9]/g, ''));
        return isNaN(n) ? 1 : n;
    }

    const GmSpider = {
        homeContent: function () {
            const defaultFilter = [{
                key: "sort", name: "排序", value: [
                    {n: "观看数", v: "views"},
                    {n: "更新时间", v: ""}
                ]
            }];
            const result = {
                class: [
                    {type_id: "popular", type_name: "热门"},
                    {type_id: "category/censored-jav", type_name: "有码"},
                    {type_id: "category/uncensored-jav", type_name: "无码"},
                    {type_id: "category/amateur", type_name: "素人"},
                    {type_id: "category/chinese-subtitles", type_name: "中文字幕"},
                    {type_id: "category/reducing-mosaic", type_name: "无码破解"},
                    {type_id: "category/english-subtitles", type_name: "英文字幕"},
                    {type_id: "tag", type_name: "类别"},
                ],
                filters: {
                    popular: [{
                        key: "sort", name: "时间", value: [
                            {n: "本月热门", v: "month"},
                            {n: "本周热门", v: "week"},
                            {n: "今日热门", v: ""}
                        ]
                    }]
                },
                list: []
            };
            result.class.forEach(item => {
                if (!result.filters[item.type_id]) result.filters[item.type_id] = defaultFilter;
            });
            result.list = parseItems($(".post, .video-item, .card-video, .thumbnail"));
            return result;
        },

        categoryContent: function (tid) {
            const result = {list: [], pagecount: 1};
            if (tid === "tag") {
                $(".categorys .child, .tag-item, .category-item").each(function () {
                    const $a = $(this).find("a").first();
                    const href = $a.attr("href");
                    if (!href) return;
                    const url = new URL(href, location.origin);
                    const parts = url.pathname.split('/').filter(Boolean);
                    if (parts.length < 3) return;
                    const text = $(this).text().trim().split("(");
                    result.list.push({
                        vod_id: parts[1] + "/" + parts[2],
                        vod_name: text[0],
                        vod_remarks: (text[1] || "").replace(")", "").trim() + " 部影片",
                        vod_tag: "folder",
                        style: {type: "rect", ratio: 1}
                    });
                });
                result.pagecount = getPageCount();
            } else {
                result.list = parseItems($(".post, .video-item, .card-video, .thumbnail"));
                result.pagecount = getPageCount();
            }
            return result;
        },

        detailContent: function (ids) {
            const slug = ids[0];
            try { $("#vserver, .video-server, .server-list").click(); } catch (e) {}

            const vodActor = [], tags = [];
            $(".post-meta .cats a, .meta .cats a, .actress a").each(function () {
                const $a = $(this);
                const href = $a.attr("href");
                if (!href) return;
                const id = new URL(href, location.origin).pathname.replace("/zh/", "");
                const name = $a.text().trim();
                vodActor.unshift('[a=cr:{"id":"' + id + '","name":"' + name + '"}/]' + name + '[/a]');
            });
            $(".post-meta .tags a, .meta .tags a, .tag a").each(function () {
                const $a = $(this);
                const href = $a.attr("href");
                if (!href) return;
                const id = new URL(href, location.origin).pathname.replace("/zh/", "");
                const name = $a.text().trim();
                tags.push('[a=cr:{"id":"' + id + '","name":"' + name + '"}/]#' + name + '[/a]');
            });

            let vodContent = $(".post-meta .img, .video-info img, .poster").attr("alt") || "";
            let vodName = vodContent.replace("[无码破解]", "").trim();
            let match = vodName.match(/^[\w|-]+/);
            if (match) {
                vodName = match[0].includes("-") ? match[0] : (vodContent.match(/^[\w]+\s[\w]+/)?.[0]?.replace(" ", "-") || vodName);
            }

            const vodPlayData = [];
            getServerButtons().each(function (i) {
                const from = ($(this).text() || "").trim() || ("线路" + (i + 1));
                const dataLink = this.getAttribute("data-link") || this.dataset.link || "";
                vodPlayData.push({
                    from: from,
                    media: [{
                        name: vodName,
                        type: "webview",
                        ext: {
                            replace: { pathname: slug, link: i },
                            dataLink: dataLink,
                            flag: from
                        }
                    }]
                });
            });

            if (vodPlayData.length === 0) {
                vodPlayData.push({
                    from: "页面嗅探",
                    media: [{
                        name: vodName,
                        type: "webview",
                        ext: { replace: { pathname: slug, link: 0 } }
                    }]
                });
            }

            return {
                list: [{
                    vod_id: slug,
                    vod_name: vodName,
                    vod_pic: formatImgUrl($(".post-meta .img, .video-info img, .poster").attr("src")),
                    vod_actor: vodActor.join(" "),
                    vod_remarks: tags.join(" "),
                    vod_content: vodContent,
                    vod_play_data: vodPlayData
                }]
            };
        },

        playerContent: function (flag, id, vipFlags) {
            return new Promise(async function (resolve) {
                const hashRaw = (window.location.hash || "").replace(/^#/, "");
                const idx = parseInt(hashRaw, 10);
                const serverIdx = isNaN(idx) ? 0 : idx;

                clearAds();
                setTimeout(clearAds, 500);
                setTimeout(clearAds, 1500);
                setTimeout(clearAds, 3000);

                const target = findTargetButton(flag, serverIdx);
                let dataLink = "";
                if (target) dataLink = target.getAttribute("data-link") || target.dataset.link || "";
                if (!dataLink) {
                    const any = document.querySelector("a.btn-server[data-link], .btn-server[data-link]");
                    if (any) dataLink = any.getAttribute("data-link") || "";
                }

                const serverType = classifyServer(flag || (target && target.textContent) || "", dataLink);
                const built = buildSupremeGateway(dataLink);

                console.log("[Supjav player] type=", serverType, "flag=", flag, "idx=", serverIdx,
                    "token=", dataLink ? dataLink.slice(0, 16) + "..." : "(empty)");

                // EVS 在参考实现里需要 Python 中继解 PNG-TS，纯 match 很难稳定播放
                if (serverType === "EVS") {
                    console.warn("[Supjav player] EVS 需要宿主特殊中继，GMSpider 仅能尽量 match");
                }

                // 1) 加载 supremejav 网关（所有线路共用入口）
                if (built && built.gateway) {
                    loadGatewayInPage(built.gateway);
                }

                // 2) 点击线路按钮，触发站点自己的播放器逻辑
                if (target) {
                    try {
                        if (target.tagName.toLowerCase() === "a") target.setAttribute("target", "_self");
                        target.click();
                        try { $(target).trigger("click"); } catch (e) {}
                    } catch (e) {
                        console.error("点击线路失败:", e);
                    }
                }

                // 3) 按线路类型等待不同时长，并轮询播放器信号
                const waitMap = { VAS: 2500, ST: 4500, VOE: 4000, EVS: 5000, LUC: 3500, FST: 3500, OTHER: 3500 };
                const waitMs = waitMap[serverType] || 3500;
                const signal = await waitForPlayerSignals(waitMs, serverType);
                console.log("[Supjav player] signal=", signal);

                const result = { type: "match" };

                // 若已拿到更接近直链的地址，优先带回（兼容支持 url 字段的宿主）
                if (signal && signal.url) {
                    result.url = signal.url;
                    result.parse = 0;
                    result.jx = 0;
                    result.header = {
                        "User-Agent": navigator.userAgent,
                        "Referer": location.href,
                        "Accept": "*/*"
                    };
                    // ST get_video 需要 streamtape referer
                    if (serverType === "ST" || /streamtape|get_video/i.test(signal.url)) {
                        result.header.Referer = "https://streamtape.com/";
                    }
                    if (serverType === "VOE" || /voe/i.test(signal.url)) {
                        result.header.Referer = "https://voe.sx/";
                    }
                } else if (built && built.gateway) {
                    result.url = built.gateway;
                    result.parse = 0;
                    result.jx = 0;
                    result.header = {
                        "User-Agent": navigator.userAgent,
                        "Referer": built.referer,
                        "Accept": "*/*"
                    };
                }

                console.log("[Supjav player] resolve", JSON.stringify(result).slice(0, 300));
                resolve(result);
            });
        },

        searchContent: function () {
            const result = {list: [], pagecount: 1};
            result.list = parseItems($(".post, .video-item, .card-video, .thumbnail"));
            result.pagecount = getPageCount();
            return result;
        }
    };

    let spiderExecuted = false;
    let checkInterval = null;

    function executeSpider() {
        if (spiderExecuted) return;
        if (detectCloudflare()) {
            console.log("检测到 Cloudflare 验证页，脚本进入静默等待...");
            return;
        }
        spiderExecuted = true;
        if (checkInterval) {
            clearInterval(checkInterval);
            checkInterval = null;
        }
        console.log("执行 Spider:", GMSpiderArgs.fName);
        try {
            const result = GmSpider[GMSpiderArgs.fName](...GMSpiderArgs.fArgs);
            console.log("Spider 结果:", result);
            if (typeof GmSpiderInject !== 'undefined') {
                if (GMSpiderArgs.fName !== "playerContent" && typeof GmSpiderInject.HideWebview === 'function') {
                    GmSpiderInject.HideWebview();
                }
                if (result && typeof result.then === 'function') {
                    result.then(res => {
                        GmSpiderInject.SetSpiderResult(JSON.stringify(res));
                    }).catch(err => {
                        console.error("playerContent Promise 执行出错:", err);
                        GmSpiderInject.SetSpiderResult(JSON.stringify({ type: "match" }));
                    });
                } else {
                    GmSpiderInject.SetSpiderResult(JSON.stringify(result));
                }
            }
        } catch (e) {
            console.error("Spider 执行出错:", e);
        }
    }

    function startCloudflareWatch() {
        if (typeof GmSpiderInject !== 'undefined') GmSpiderInject.ShowWebview();
        let pollCount = 0;
        const maxPoll = 120;
        checkInterval = setInterval(function () {
            pollCount++;
            const hasContent = $(".post, .video-item, .card-video, .thumbnail").length > 0;
            if (hasContent && !detectCloudflare()) {
                clearInterval(checkInterval);
                checkInterval = null;
                console.log("Cloudflare 验证通过，准备执行 Spider...");
                executeSpider();
            } else if (pollCount >= maxPoll) {
                clearInterval(checkInterval);
                checkInterval = null;
                console.log("Cloudflare 验证等待超时，请手动点击验证或刷新页面。");
            }
        }, 1000);
    }

    function isPlayerHostPage() {
        try {
            const h = location.hostname;
            return /supremejav\.com$|streamtape\.com$|tapecontent\.net$|voe\.sx$|voeunblock|voeunbl0ck|turbovid|emturbovid|turboviplay/i.test(h);
        } catch (e) { return false; }
    }

    $(document).ready(function () {
        setTimeout(function () {
            // 已在播放器域名上：清广告并尽量触发播放后 match
            if (isPlayerHostPage()) {
                clearAds();
                tryClickStreamtapePlay();
                spiderExecuted = true;
                console.log("当前为播放器页:", location.hostname, "→ match");
                setTimeout(function () {
                    if (typeof GmSpiderInject !== 'undefined') {
                        const extra = {};
                        const st = tryClickStreamtapePlay();
                        if (st) {
                            extra.url = st;
                            extra.parse = 0;
                            extra.header = { Referer: "https://streamtape.com/", "User-Agent": navigator.userAgent };
                        }
                        GmSpiderInject.SetSpiderResult(JSON.stringify(Object.assign({ type: "match" }, extra)));
                    }
                }, 1500);
                return;
            }
            if (detectCloudflare()) {
                console.log("启动时检测到 Cloudflare，开启轮询等待...");
                startCloudflareWatch();
            } else {
                executeSpider();
            }
        }, 2500);
    });

})();
