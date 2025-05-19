ace.define("ace/theme/twilight-css", ["require", "exports", "module"]), ace.define("ace/theme/twilight", ["require", "exports", "module", "ace/theme/twilight-css", "ace/lib/dom"], function (e, t, n) { t.isDark = !0, t.cssClass = "ace-twilight", t.cssText = e("./twilight-css"); var r = e("../lib/dom"); r.importCssString(t.cssText, t.cssClass, !1) }); (function () {
    ace.require(["ace/theme/twilight"], function (m) {
        if (typeof module == "object" && typeof exports == "object" && module) {
            module.exports = m
        }
    })
})()