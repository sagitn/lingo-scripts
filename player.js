// signature: MEYCIQC99V14AANlKq3Gue86bH1yT2OtFx5uaqAxxR4meKB2+AIhALycmtGLSkpkZOfS787+NEz/+xiKEFXAqukt4QBAJFlA
// lingo-api: 1; version: 3
// 一次运行一个独立实例。索引仅在本次页面快照内有效。
var phase = 0, round = 1, step = 0, prior = 0, work = false;
var resume = "", resumeQ = 1, confirmed = 0, attempts = 0, current = -1;
var account = "", chapter = "", before = "", done = [], stable = 0, signature = "";
var progressAt = -1, retryAt = 0, exitStep = 0;
var entryReadyAt = -1, pendingCard = "", cardSince = 0;
var outsideAt = -1, missingAt = -1, profileAt = -1, profileKey = "";
var entering = false, opened = false, failures = 0;
var pendingPlays = 0, pendingChapter = "", pendingQ = 1, playedAt = 0;

function clearPending() {
    pendingPlays = 0;
    pendingChapter = "";
}

function tick(view) {
    var now = view.now, a = view.nodes, log = [], observe = false;
    if (progressAt < 0) progressAt = now;
    for (var i = 0; i < a.length; i++) {
        var n = a[i];
        n.index = i;
        n.children = [];
        n.value = n.text || n.desc;
        if (n.parent >= 0) a[n.parent].children.push(n);
    }
    function find(key, group) {
        var list = group || a, desc = null, text = null;
        for (var i = 0; i < list.length; i++) {
            var n = list[i];
            if (!n.visible) continue;
            if (n.id === key || n.id === "com.tencent.wework:id/" + key) return n;
            if (!desc && n.desc === key) desc = n;
            if (!text && n.text === key) text = n;
        }
        return desc || text;
    }
    function val(key) { var n = find(key); return n ? n.value : ""; }
    function subtree(root, limit) {
        var list = [root];
        for (var i = 0; i < list.length && (!limit || list.length <= limit); i++)
            for (var j = 0; j < list[i].children.length; j++) list.push(list[i].children[j]);
        return list;
    }
    function result(action, node, wait) {
        return {phase: phase, round: round, attempts: attempts, confirmed: confirmed,
            account: account, chapter: chapter, xp: current, observe: observe, log: log,
            action: action || "wait", target: node ? node.index : -1, delay: wait || "check"};
    }
    function tap(n, wait) { return n && n.visible && n.w > 0 && n.h > 0 ? result("tap", n, wait) : result(); }
    function stop(why) { var r = result(); r.stop = why; return r; }
    function progress() { progressAt = now; retryAt = 0; }
    function recover(why, replay) {
        if (++failures > 3) return stop("连续重进 3 次仍无进展，停止连播：" + why);
        if (replay) {
            resume = pendingChapter; resumeQ = pendingQ;
            var index = done.indexOf(resume);
            if (index >= 0) done.splice(index);
        } else if (phase === 2) {
            resume = chapter; resumeQ = Math.max(1, confirmed + 1);
        }
        clearPending();
        outsideAt = missingAt = entryReadyAt = profileAt = -1;
        phase = 5; work = false; stable = exitStep = 0; signature = pendingCard = ""; progress();
        log.push("恢复 #" + (++attempts) + "：" + why + "；退出小程序再核对账号" +
            (resume ? "，待续 " + resume + " 第" + resumeQ + "句" : ""));
        return result();
    }
    // 超时按实际时间计算，检查频率提高后仍给慢页面留足时间。
    if (now - progressAt >= 38500) {
        if (phase === 4 || phase === 5) return stop("无法确认已退出小程序，停止连播");
        return recover("界面无进展，阶段 " + phase);
    }
    if (!a.length) {
        outsideAt = profileAt = entryReadyAt = -1;
        if (now < retryAt) return result();
        retryAt = now + 3000;
        return result("launch");
    }
    var xp = find("headerXp"), score = /经验值[：:]\s*(\d+)/.exec(val("headerXp"));
    var points = score ? +score[1] : -1;
    var tab = find("工作台"), nav = find("nae");
    // A split-screen workbench can coexist with the lesson. An empty header is not an exit.
    var web = xp || find("oe9") || find("courseList") || find("profileWecomUserid") ||
        find("courseTitle") || a.some(function(n) { return n.visible && /^LingoSpeak!/i.test(n.value); });
    if (phase === 4 || phase === 5) {
        if (!web && (tab || nav)) {
            if (outsideAt < 0) outsideAt = now;
            if (now - outsideAt < 700) return result("wait", null, 700 - (now - outsideAt));
            entering = true; opened = work = false;
            if (phase === 4) { round++; done = []; chapter = ""; confirmed = 0; }
            phase = 0; progress(); log.push("已确认退出小程序，重新进入工作台");
            return result();
        }
        outsideAt = -1;
        if (now < retryAt) return result();
        if (exitStep >= 6) return stop("退出小程序 6 次仍未回到企业微信，停止连播");
        retryAt = now + 3000;
        var close = find("n54") || find("o6g");
        if (exitStep++ === 0 && web && close) return tap(close, 500);
        return result("back", null, 500);
    }
    if (!xp) {
        profileAt = entryReadyAt = -1;
        if (phase === 1 || phase === 2) {
            if (missingAt < 0) missingAt = now;
            return now - missingAt < 1800 ? result() : recover("运行中丢失小程序页面");
        }
        if (web || now < retryAt) return result();
        var app = find("Lingo Speak"), entry = app || find("更多");
        if (work && entry) {
            opened = !!app;
            retryAt = now + (app ? 3500 : 1500);
            return tap(entry);
        }
        if (!tab) {
            if (nav) {
                var tabs = nav.children.filter(function (n) { return n.clickable; });
                if (tabs.length === 4) tab = tabs[2];
            }
        }
        if (tab) { work = true; retryAt = now + 600; }
        return tap(tab);
    }
    missingAt = -1;
    if (entering && !opened) return recover("未点击入口就重新出现小程序");
    // XP often arrives on the next question. Count plays since the last actual increase.
    if ((phase === 1 || phase === 2) && points > current) {
        current = points; observe = true; failures = 0; clearPending();
    }
    var ok = find("确定") || find("知道了");
    if (ok) {
        entryReadyAt = -1;
        var course = val("courseTitle");
        for (var k = ok.parent; k >= 0; k = a[k].parent) {
            var group = subtree(a[k], 12);
            if (group.length > 12) break;
            if (course && find(course, group) && group.some(function (n) {
                return n.value.length > course.length && n.value.length > 40;
            })) return tap(ok, 400);
        }
        return stop("遇到未识别的确认弹窗");
    }
    if (phase === 0) {
        var uid = find("profileWecomUserid");
        if (!uid) { profileAt = -1; return tap(find("我的"), 300); }
        var id = uid.value.trim();
        if (!/[A-Za-z0-9]/.test(id) || /^(?:0+|null|undefined|loading[. ]*)$/i.test(id) ||
                points < 0 || (points === 0 && current > 0)) {
            profileAt = -1;
            return result();
        }
        var key = id + "|" + points;
        if (key !== profileKey || profileAt < 0) { profileKey = key; profileAt = now; }
        var changed = account && account !== id;
        var settle = points === 0 ? 4000 : changed ? 2000 : 700;
        if (now - profileAt < settle) return result("wait", null, 200);
        if (changed) return stop("账号已变化，停止连播");
        if (points < current) return result();
        if (points > current) failures = 0;
        account = id; current = points; observe = true; phase = 1; progress();
        log.push((entering ? "重进后" : "") + "账号校验通过 · 轮次 " + round + " 起始 " + xp.value);
        entering = opened = false;
        profileAt = -1;
    }
    if (points < current) return result();
    var list = find("courseList"), practice = find("练习");
    if (phase === 1) {
        if (!list) { pendingCard = ""; return tap(practice, 300); }
        var top = Math.max(list.y, xp.y + xp.h), bottom = list.y + list.h, visible = "";
        if (practice && practice.y > top) bottom = Math.min(bottom, practice.y);
        for (var ci = 0; ci < list.children.length; ci++) {
            var card = subtree(list.children[ci]), title = "", btn = null;
            for (var j = 0; j < card.length; j++) {
                var item = card[j], s = item.value;
                if (s.indexOf("开始") === 0) { if (item.visible) btn = item; }
                else if (s.length > title.length && !/^\d+\s*句/.test(s)) title = s;
            }
            if (!btn || btn.w <= 0 || btn.h <= 0 || btn.y < top || btn.y + btn.h > bottom ||
                btn.x < list.x || btn.x + btn.w > list.x + list.w) continue;
            visible += title + btn.y;
            if (title && done.indexOf(title) < 0 && (!resume || resume === title)) {
                // Scrolling can continue after the first visible frame. Never tap a saved node.
                var cardKey = [title, btn.x, btn.y, btn.w, btn.h].join("|");
                if (cardKey !== pendingCard) { pendingCard = cardKey; cardSince = now; }
                if (now - cardSince < 200) return result("wait", null, 200 - (now - cardSince));
                pendingCard = "";
                chapter = title; confirmed = resume ? resumeQ - 1 : 0;
                stable = step = prior = 0; signature = ""; phase = 2; progress();
                entryReadyAt = -1;
                retryAt = now + 1500;
                return tap(btn);
            }
        }
        pendingCard = "";
        stable = visible && visible === signature ? stable + 1 : 0; signature = visible;
        if (stable >= 2 && !resume && done.length) {
            log.push("轮次 " + round + " 完成，等待确认退出小程序");
            clearPending();
            phase = 4; work = false; stable = exitStep = 0; signature = ""; outsideAt = -1;
            progress(); return result();
        }
        if (bottom <= top) return result();
        var scroll = result("scroll", list, 600);
        scroll.top = top; scroll.bottom = bottom;
        return scroll;
    }
    if (chapter !== val("courseTitle")) {
        entryReadyAt = -1;
        if (step === 0 && now >= retryAt && val("courseTitle") && practice && !list) {
            log.push("章节不符，返回练习重新定位：" + chapter);
            resume = chapter;
            phase = 1;
            return tap(practice, 300);
        }
        if (!list || now < retryAt) return result();
        retryAt = now + 1500;
        return tap(find(chapter, subtree(list)));
    }
    var counter = /^(\d+)\/(\d+)$/.exec(val("counter"));
    if (!counter) { entryReadyAt = -1; return result(); }
    var q = +counter[1], total = +counter[2];
    if (step === 0) {
        var target = resume ? Math.min(total, resumeQ) : 1;
        if (q !== target) {
            entryReadyAt = -1;
            return tap(find(q > target ? "btnPrev" : "btnNext"), 250);
        }
        // Start only after the target question is usable. Re-locate it on the next snapshot.
        var first = find("btnPlayInline");
        if (!first || first.enabled === false || first.w <= 0 || first.h <= 0) {
            entryReadyAt = -1;
            return result();
        }
        var entryMs = typeof view.entryMs === "number" ? view.entryMs : 800;
        if (entryReadyAt < 0) {
            entryReadyAt = now;
            log.push("入章等待 " + entryMs + " ms · " + chapter + " · 第" + q + "句");
        }
        var remaining = entryReadyAt + entryMs - now;
        if (remaining > 0) return result("wait", null, remaining);
        resume = ""; resumeQ = 1;
    }
    if (step === 3 && q === prior) {
        if (now < retryAt) return result();
        retryAt = now + 400;
        return tap(find("btnNext"));
    }
    if (step !== 2) {
        var play = tap(find("btnPlayInline"), "play");
        if (play.action === "tap") {
            if (!pendingPlays) { pendingChapter = chapter; pendingQ = q; }
            pendingPlays++; playedAt = now;
            step = 2; before = xp.value; prior = q; progress();
        }
        return play;
    }
    if (pendingPlays >= 5) {
        if (now - playedAt < 2000) return result("wait", null, 200);
        return recover("连续 5 句经验未增加", true);
    }
    confirmed = q; progress();
    log.push("轮 " + round + " · " + chapter + " · " + q + "/" + total + " · " + before + " → " + xp.value);
    if (q < total) {
        step = 3; retryAt = now + 400;
        return tap(find("btnNext"), "next");
    }
    done.push(chapter); phase = 1; step = 0;
    return tap(practice, 300);
}
