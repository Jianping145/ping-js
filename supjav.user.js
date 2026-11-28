// ==UserScript==
// @name         Supjav
// @namespace    gmspider
// @version      2026.11.28.4
// @description  Supjav GMSpider (DOM提取版: 点击线路后从播放器元素直接提取真实m3u8/mp4直链)
// @author       Luomo (refactored by Minis, fixed by Kimi & AI)
// @match        https://supjav.com/*
// @require      https://cdn.jsdelivr.net/npm/jquery@3.7.1/dist/jquery.slim.min.js
// @grant        GM_cookie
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
            $(".movv-ad, .play-ad, #lcb, .adsbox, .ad-overlay, .live-box, [id*='live'], [class*='lovenube'], .popup-ad, .pop-under, .banner-ad").remove();
            $("iframe").each(function () {
                const src = (this.src || "").toLowerCase();
                if (!src) return;
                if (src.indexOf("ad") !== -1 || src.indexOf("popup") !== -1 ||
                    src.indexOf("prebid") !== -1 || src.indexOf("doubleclick") !== -1 ||
                    src.indexOf("exoclick") !== -1 || src.indexOf("lovenube") !== -1) {
                    $(this).remove();
                }
            });
            $("div").each(function() {
                const $this = $(this);
                if ($this.is('body, html, #app, .video-wrap')) return;
                const zIndex = parseInt($this.css('z-index')) || 0;
                const position = $this.css('position');
                if (zIndex > 99 && (position === 'fixed' || position === 'absolute')) {
                    const width = $this.width() || 0;
                    const height = $this.height() || 0;
                    const bg = $this.css('background-color');
                    const id = ($this.attr('id') || '').toLowerCase();
                    const cls = ($this.attr('class') || '').toLowerCase();
                    if (width > window.innerWidth * 0.6 && height > window.innerHeight * 0.6) {
                        if (bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent' || id.includes('ad') || cls.includes('ad') || cls.includes('popup')) {
                            $this.remove();
                        }
                    }
                }
            });
        } catch (e) {}
    }

    function getServerButtons() {
        let $btns = $(".video-wrap .cd-server:first a.btn-server, .video-wrap .cd-server:first .btn-server");
        if ($btns.length === 0) $btns = $(".video-wrap a.btn-server, .video-wrap .btn-server");
        if ($btns.length === 0) $btns = $("a.btn-server, .btn-server, .server-btn");
        return $btns;
    }

    function findTargetButton(flag, serverIdx) {
        const list = getServerButtons().toArray();
        if (list.length === 0) return null;
        const name = (flag || "").toString().trim().toUpperCase();
        if (name) {
            for (let i = 0; i < list.length; i++) {
                const t = (list[i].textContent || list[i].innerText || "").trim().toUpperCase();
                if (t === name || t.indexOf(name) !== -1) {
                    return list[i];
                }
            }
        }
        const idx = Math.min(Math.max(0, serverIdx | 0), list.length - 1);
        return list[idx];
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
                vodActor.unshift(`[a=cr:{"id":"${id}","name":"${name}"}/]${name}[/a]`);
            });
            $(".post-meta .tags a, .meta .tags a, .tag a").each(function () {
                const $a = $(this);
                const href = $a.attr("href");
                if (!href) return;
                const id = new URL(href, location.origin).pathname.replace("/zh/", "");
                const name = $a.text().trim();
                tags.push(`[a=cr:{"id":"${id}","name":"${name}"}/]#${name}[/a]`);
            });

            let vodContent = $(".post-meta .img, .video-info img, .poster").attr("alt") || "";
            let vodName = vodContent.replace("[无码破解]", "").trim();
            let match = vodName.match(/^[\w|-]+/);
            if (match) {
                vodName = match[0].includes("-") ? match[0] : vodContent.match(/^[\w]+\s[\w]+/)?.[0]?.replace(" ", "-") || vodName;
            }

            const vodPlayData = [];
            getServerButtons().each(function (i) {
                const from = ($(this).text() || "").trim() || `线路${i + 1}`;
                vodPlayData.push({
                    from: from,
                    media: [{
                        name: vodName,
                        type: "webview",
                        ext: {replace: {pathname: slug, link: i}}
                    }]
                });
            });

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

        // 【核心修复】点击线路后，直接从播放器 DOM 元素提取真实视频直链
        playerContent: function (flag, id, vipFlags) {
            const hashRaw = (window.location.hash || "").replace(/^#/, "");
            const idx = parseInt(hashRaw, 10);
            const serverIdx = isNaN(idx) ? 0 : idx;
            console.log("playerContent flag=", flag, "idx=", serverIdx);

            // 拦截弹窗广告
            try {
                if (unsafeWindow) {
                    unsafeWindow.open = function(url) {
                        console.log("已拦截弹窗广告:", url);
                        return null;
                    };
                }
            } catch(e) {}

            return new Promise((resolve) => {
                let attempts = 0;
                const maxAttempts = 20; // 最多轮询20次，每次500ms，共10秒

                const pollForVideoSrc = () => {
                    attempts++;
                    clearAds();

                    // 策略1：查找 video 标签的 src 属性
                    const $video = $("video").first();
                    if ($video.length > 0) {
                        const src = $video.attr('src') || $video.find('source').first().attr('src');
                        if (src && (src.includes('.m3u8') || src.includes('.mp4'))) {
                            console.log("从 video 标签提取到直链:", src);
                            resolve({ parse: 0, url: src, header: {} });
                            return;
                        }
                    }

                    // 策略2：查找包含 m3u8/mp4 的 iframe (有些播放器在 iframe 里)
                    let iframeSrc = null;
                    $("iframe").each(function() {
                        const src = $(this).attr('src') || '';
                        if (src.includes('.m3u8') || src.includes('.mp4')) {
                            iframeSrc = src;
                            return false; // break
                        }
                    });
                    if (iframeSrc) {
                        console.log("从 iframe 提取到直链:", iframeSrc);
                        resolve({ parse: 0, url: iframeSrc, header: {} });
                        return;
                    }

                    // 策略3：在页面的 script 标签或全局变量中搜索直链（应对动态加载）
                    const pageHtml = document.documentElement.innerHTML;
                    const m3u8Match = pageHtml.match(/https?:\/\/[^\s"'<>]+?\.m3u8[^\s"'<>]*/);
                    if (m3u8Match && m3u8Match[0]) {
                        console.log("从页面源码中提取到 m3u8 直链:", m3u8Match[0]);
                        resolve({ parse: 0, url: m3u8Match[0], header: {} });
                        return;
                    }

                    // 如果没找到，且还没超过最大尝试次数，继续轮询
                    if (attempts < maxAttempts) {
                        setTimeout(pollForVideoSrc, 500);
                    } else {
                        // 超时仍未找到，回退到 match 嗅探模式
                        console.log("DOM提取超时，回退到 match 嗅探模式");
                        resolve({ type: "match" });
                    }
                };

                // 先点击目标线路按钮，触发视频加载
                const target = findTargetButton(flag, serverIdx);
                if (target) {
                    console.log("点击线路按钮:", $(target).text());
                    $(target).trigger('click');
                } else {
                    console.log("未找到线路按钮，直接开始轮询DOM...");
                }

                // 开始轮询
                setTimeout(pollForVideoSrc, 800);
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
                // 处理 Promise 类型的返回结果（playerContent）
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

    $(document).ready(function () {
        setTimeout(function () {
            if (detectCloudflare()) {
                console.log("启动时检测到 Cloudflare，开启轮询等待...");
                startCloudflareWatch();
            } else {
                executeSpider();
            }
        }, 3000);
    });

})();